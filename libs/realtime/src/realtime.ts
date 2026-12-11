import { Logger } from '@mapit/logging';
import {
  effect,
  inject,
  Injectable,
  InjectionToken,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { Client, type IMessage, type StompConfig, type StompSubscription } from '@stomp/stompjs';
import { Observable, Subject, filter } from 'rxjs';
import {
  NOTIFICATION_USER_DESTINATION,
  parseNotificationInvalidation,
  sameNotificationSession,
  validNotificationSession,
  type NotificationInvalidation,
  type NotificationRealtimeSession,
} from './notification-invalidation';

export type RealtimeConnectionState =
  'idle' | 'connecting' | 'connected' | 'disconnected' | 'disabled' | 'error';

export type SpaceElementState =
  'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' | 'OUT_OF_SERVICE';

export interface SpaceElementStatePayload {
  readonly spaceElementId: string;
  readonly previousState?: SpaceElementState;
  readonly state: SpaceElementState;
}

export interface RealtimeEventEnvelope {
  readonly eventId: string;
  readonly eventType: 'space-element.state.changed.v1';
  readonly schemaVersion: 1;
  readonly occurredAt: string;
  readonly establishmentId: string;
  readonly sectorId?: string;
  readonly aggregateVersion: number;
  readonly payload: SpaceElementStatePayload;
}

export interface ReservationPaymentEvent {
  readonly eventId: string;
  readonly eventType: 'payment.status.changed' | 'reservation.checked_in';
  readonly schemaVersion: 1;
  readonly occurredAt: string;
  readonly establishmentId: string;
  readonly reservationId: string;
  readonly paymentId: string;
  readonly status:
    | 'PENDING'
    | 'PENDING_MANUAL_VERIFICATION'
    | 'CONFIRMED'
    | 'FAILED'
    | 'EXPIRED'
    | 'CANCELLED'
    | 'RECONCILIATION_REQUIRED';
}

export interface RealtimeConfig {
  /** Binding opcional para superficies staff; la consola aporta sesión vigente y nonce por login.
   * No autoriza solicitudes ni se envía como identidad al servidor. */
  readonly notificationSession?: () => NotificationRealtimeSession | null;
  /** Lee el valor runtime en cada intento de conexión. */
  readonly brokerUrl: () => string;
  /** Lee el JWT actual; solo se envía en STOMP CONNECT. */
  readonly accessToken: () => string | null;
  /** Kill switch. En false, el cliente desconecta y no reintenta. */
  readonly enabled: () => boolean;
  readonly reconnectInitialDelayMs?: number;
  readonly reconnectMaxDelayMs?: number;
}

export const REALTIME_CONFIG = new InjectionToken<RealtimeConfig>('mapit.realtime.config', {
  providedIn: 'root',
  factory: () => ({
    brokerUrl: () => '',
    accessToken: () => null,
    enabled: () => false,
  }),
});

export type StompClientLike = Pick<
  Client,
  | 'active'
  | 'reconnectDelay'
  | 'connectHeaders'
  | 'beforeConnect'
  | 'onConnect'
  | 'onStompError'
  | 'onWebSocketClose'
  | 'onWebSocketError'
  | 'activate'
  | 'deactivate'
  | 'subscribe'
>;

export type StompClientFactory = (config: StompConfig) => StompClientLike;

export const REALTIME_STOMP_CLIENT_FACTORY = new InjectionToken<StompClientFactory>(
  'mapit.realtime.stomp-client-factory',
  { providedIn: 'root', factory: () => (config) => new Client(config) },
);

export function provideRealtime(configFactory: () => RealtimeConfig): {
  provide: typeof REALTIME_CONFIG;
  useFactory: () => RealtimeConfig;
} {
  return { provide: REALTIME_CONFIG, useFactory: configFactory };
}

interface TopicState {
  readonly references: Set<symbol>;
  subscription: StompSubscription | undefined;
}

interface ReservationCreatedEvent {
  readonly eventId: string;
  readonly eventType: 'reservation.created.v1' | 'reservation.updated.v1';
  readonly schemaVersion: 1;
  readonly establishmentId: string;
}

const TOPIC_PREFIX = '/topic/establishments/';

/**
 * Cliente STOMP agnóstico de la aplicación.
 *
 * <p>No importa autenticación ni feature flags concretos: la app entrega funciones para leer el
 * token y el kill switch. Así el mismo adaptador sirve para consola, tests y futuras superficies.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeClient {
  private readonly config = inject(REALTIME_CONFIG);
  private readonly logger = inject(Logger);
  private lastFailureLog = -Infinity;
  private lastInvalidLog = -Infinity;
  private readonly factory = inject(REALTIME_STOMP_CLIENT_FACTORY);
  private readonly estado = signal<RealtimeConnectionState>('idle');
  private readonly errores = new Subject<unknown>();
  private readonly eventos = new Subject<RealtimeEventEnvelope>();
  private readonly paymentEventos = new Subject<ReservationPaymentEvent>();
  private readonly reservationChanges = new Subject<ReservationCreatedEvent>();
  private readonly notificationEvents = new Subject<{
    session: NotificationRealtimeSession;
    event: NotificationInvalidation;
  }>();
  private boundNotificationSession: NotificationRealtimeSession | null = null;
  private readonly topics = new Map<string, TopicState>();
  private client: StompClientLike | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retryAttempt = 0;
  private requested = false;
  private identityRevision = 0;
  private stopping = false;

  readonly connectionState: Signal<RealtimeConnectionState> = this.estado.asReadonly();
  readonly errors = this.errores.asObservable();
  readonly events = this.eventos.asObservable();
  readonly paymentEvents = this.paymentEventos.asObservable();

  constructor() {
    effect(() => {
      if (!this.config.notificationSession) return;
      this.config.notificationSession();
      untracked(() => this.syncIdentity());
    });
    effect(() => {
      if (!this.config.enabled()) {
        void this.stopForKillSwitch();
      } else if (this.requested && this.estado() === 'disabled') {
        this.startTransport();
      }
    });
  }

  /** Solicita una conexión. Sin flag o JWT no abre el socket. */
  connect(): void {
    this.requested = true;
    if (this.syncIdentity()) return;
    if (!this.config.enabled()) {
      this.estado.set('disabled');
      return;
    }
    this.startTransport();
  }

  /** Cierra el socket y, por defecto, olvida las salas solicitadas. */
  async disconnect(clearSubscriptions = true): Promise<void> {
    const closing = this.client;
    const revision = ++this.identityRevision;
    this.requested = false;
    this.stopping = true;
    this.clearRetryTimer();
    if (clearSubscriptions) this.clearTopics();
    await this.deactivateClient();
    if (this.client !== closing || revision !== this.identityRevision) return;
    this.client = null;
    this.stopping = false;
    this.estado.set('idle');
  }

  /** Se suscribe a todos los eventos de un establecimiento. */
  subscribeEstablishment(establishmentId: string): Observable<RealtimeEventEnvelope> {
    return this.subscribeTopic(
      `${TOPIC_PREFIX}${encodeURIComponent(establishmentId)}`,
      (event) => event.establishmentId === establishmentId,
    );
  }

  /** Comparte la misma suscripción y transporte; preserva el contrato del stream espacial. */
  subscribeEstablishmentPayments(establishmentId: string): Observable<ReservationPaymentEvent> {
    return new Observable((subscriber) => {
      const room = this.subscribeEstablishment(establishmentId).subscribe();
      const events = this.paymentEventos
        .pipe(filter((event) => event.establishmentId === establishmentId))
        .subscribe(subscriber);
      return () => {
        room.unsubscribe();
        events.unsubscribe();
      };
    });
  }

  /** Reservation invalidations share the establishment subscription and carry no customer data. */
  subscribeEstablishmentReservations(establishmentId: string): Observable<ReservationCreatedEvent> {
    return new Observable((subscriber) => {
      const room = this.subscribeEstablishment(establishmentId).subscribe();
      const events = this.reservationChanges
        .pipe(filter((event) => event.establishmentId === establishmentId))
        .subscribe(subscriber);
      return () => {
        room.unsubscribe();
        events.unsubscribe();
      };
    });
  }

  /** Se suscribe a los eventos del sector dentro de un establecimiento. */
  subscribeSector(establishmentId: string, sectorId: string): Observable<RealtimeEventEnvelope> {
    return this.subscribeTopic(
      `${TOPIC_PREFIX}${encodeURIComponent(establishmentId)}/sectors/${encodeURIComponent(sectorId)}`,
      (event) => event.establishmentId === establishmentId && event.sectorId === sectorId,
    );
  }

  /** Disponibilidad local del conector preparado; jamás sustituye autorización backend. */
  canSubscribeNotifications(session: NotificationRealtimeSession): boolean {
    return (
      this.config.enabled() &&
      validNotificationSession(session) &&
      sameNotificationSession(session, this.config.notificationSession?.())
    );
  }

  /** Reutiliza el socket y destino fijo. Ausente por defecto en la configuración de producción. */
  subscribeNotificationInvalidations(
    session: NotificationRealtimeSession,
  ): Observable<NotificationInvalidation> {
    const expected = { ...session };
    return new Observable((subscriber) => {
      if (!this.canSubscribeNotifications(expected)) {
        subscriber.error(new Error('Canal privado de notificaciones no disponible'));
        return;
      }
      this.connect();
      const release = this.retainTopic(NOTIFICATION_USER_DESTINATION);
      const events = this.notificationEvents
        .pipe(
          filter(
            ({ session: bound }) =>
              sameNotificationSession(bound, expected) && this.canSubscribeNotifications(expected),
          ),
        )
        .subscribe({ next: ({ event }) => subscriber.next(event) });
      return () => {
        events.unsubscribe();
        release();
      };
    });
  }

  /** Cierra primero la identidad anterior y nunca recicla sus salas ni callbacks. */
  private syncIdentity(): boolean {
    if (!this.config.notificationSession) return false;
    const next = this.config.notificationSession() ?? null;
    if (
      (!next && !this.boundNotificationSession) ||
      sameNotificationSession(next, this.boundNotificationSession)
    )
      return false;
    this.boundNotificationSession = next ? { ...next } : null;
    const previous = this.client;
    if (!previous) return false;
    const revision = ++this.identityRevision;
    this.client = null;
    this.clearRetryTimer();
    this.clearTopics();
    this.estado.set('idle');
    if (!next) this.requested = false;
    void previous.deactivate().finally(() => {
      if (revision === this.identityRevision && this.requested && this.config.enabled())
        this.startTransport();
    });
    return true;
  }

  private startTransport(): void {
    if (this.client?.active || this.estado() === 'connecting') return;
    const brokerUrl = this.config.brokerUrl();
    const token = this.config.accessToken();
    if (!brokerUrl || !token) {
      this.estado.set('disconnected');
      return;
    }

    this.stopping = false;
    this.clearRetryTimer();
    this.estado.set('connecting');
    const notificationSession = this.config.notificationSession?.();
    this.boundNotificationSession =
      notificationSession && validNotificationSession(notificationSession)
        ? { ...notificationSession }
        : null;
    const client = this.factory({
      brokerURL: brokerUrl,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 0,
    });
    this.client = client;
    client.reconnectDelay = 0;
    client.beforeConnect = () => {
      if (client !== this.client) throw new Error('Sesión de tiempo real anterior');
      if (!this.config.enabled()) throw new Error('realtime.websocket está desactivado');
      const currentToken = this.config.accessToken();
      if (!currentToken) throw new Error('No hay JWT para abrir WebSocket');
      client.connectHeaders = { Authorization: `Bearer ${currentToken}` };
    };
    client.onConnect = () => {
      if (client !== this.client) return;
      this.logger.log('INFO', 'realtime.connected');
      this.lastFailureLog = -Infinity;
      this.retryAttempt = 0;
      this.estado.set('connected');
      for (const topic of this.topics.keys()) this.ensureTopicSubscription(topic);
    };
    client.onStompError = (frame) => {
      if (client !== this.client) return;
      this.logTransportFailure();
      this.errores.next(frame);
      this.estado.set('error');
    };
    client.onWebSocketError = (error) => {
      if (client !== this.client) return;
      this.logTransportFailure();
      this.errores.next(error);
      this.estado.set('error');
    };
    client.onWebSocketClose = () => {
      if (client !== this.client) return;
      this.disposeTopicSubscriptions();
      if (this.stopping) return;
      // STOMP sigue active tras un cierre de red aunque reconnectDelay sea 0.
      // Soltar ese cliente permite que nuestro backoff cree el siguiente socket.
      this.client = null;
      void client.deactivate().catch(() => this.logTransportFailure());
      if (!this.config.enabled()) {
        this.estado.set('disabled');
        return;
      }
      this.estado.set('disconnected');
      this.logTransportFailure();
      this.scheduleReconnect();
    };
    client.activate();
  }

  private scheduleReconnect(): void {
    if (!this.requested || this.stopping || !this.config.enabled() || this.retryTimer) return;
    const initial = this.config.reconnectInitialDelayMs ?? 250;
    const maximum = this.config.reconnectMaxDelayMs ?? 30_000;
    const delay = Math.min(initial * 2 ** this.retryAttempt, maximum);
    this.retryAttempt += 1;
    this.logger.log(
      this.retryAttempt === 1 || (this.retryAttempt & (this.retryAttempt - 1)) === 0
        ? 'WARN'
        : 'DEBUG',
      'realtime.retry',
      { attempt: this.retryAttempt, retry_delay_ms: delay },
    );
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      if (this.requested) this.startTransport();
    }, delay);
  }

  private subscribeTopic(
    topic: string,
    matches: (event: RealtimeEventEnvelope) => boolean,
  ): Observable<RealtimeEventEnvelope> {
    return new Observable<RealtimeEventEnvelope>((subscriber) => {
      const release = this.retainTopic(topic);
      const events = this.eventos.pipe(filter(matches)).subscribe(subscriber);
      return () => {
        events.unsubscribe();
        release();
      };
    });
  }

  private retainTopic(topic: string): () => void {
    const reference = Symbol(topic);
    const state = this.topics.get(topic) ?? {
      references: new Set<symbol>(),
      subscription: undefined,
    };
    state.references.add(reference);
    this.topics.set(topic, state);
    this.ensureTopicSubscription(topic);
    return () => {
      if (this.topics.get(topic) !== state) return;
      state.references.delete(reference);
      if (!state.references.size) {
        state.subscription?.unsubscribe();
        this.topics.delete(topic);
      }
    };
  }

  private ensureTopicSubscription(topic: string): void {
    const client = this.client;
    const state = this.topics.get(topic);
    if (!client || !state || state.subscription || this.estado() !== 'connected') return;
    if (topic === NOTIFICATION_USER_DESTINATION) {
      const bound = this.boundNotificationSession;
      if (!bound || !this.canSubscribeNotifications(bound)) return;
      state.subscription = client.subscribe(topic, (message) => {
        if (
          client !== this.client ||
          this.topics.get(topic) !== state ||
          this.estado() !== 'connected' ||
          !this.canSubscribeNotifications(bound)
        )
          return;
        const event = parseNotificationInvalidation(message.body);
        if (event) this.notificationEvents.next({ session: bound, event });
        else {
          this.logInvalidMessage();
          this.errores.next(new Error('Aviso de notificación inválido'));
        }
      });
    } else state.subscription = client.subscribe(topic, (message) => this.acceptMessage(message));
  }

  private acceptMessage(message: IMessage): void {
    try {
      const parsed: unknown = JSON.parse(message.body);
      if (isRealtimeEventEnvelope(parsed)) this.eventos.next(parsed);
      else if (isReservationPaymentEvent(parsed)) this.paymentEventos.next(parsed);
      else if (isReservationCreatedEvent(parsed)) this.reservationChanges.next(parsed);
      else {
        this.logInvalidMessage();
        this.errores.next(new Error('Envelope STOMP inválido'));
      }
    } catch (error) {
      this.logTransportFailure();
      this.errores.next(error);
    }
  }

  private logTransportFailure(): void {
    const now = Date.now();
    this.logger.log(now - this.lastFailureLog >= 60_000 ? 'WARN' : 'DEBUG', 'realtime.failed');
    if (now - this.lastFailureLog >= 60_000) this.lastFailureLog = now;
  }

  private logInvalidMessage(): void {
    const now = Date.now();
    this.logger.log(
      now - this.lastInvalidLog >= 60_000 ? 'WARN' : 'DEBUG',
      'realtime.message.invalid',
    );
    if (now - this.lastInvalidLog >= 60_000) this.lastInvalidLog = now;
  }

  private disposeTopicSubscriptions(): void {
    for (const state of this.topics.values()) {
      state.subscription?.unsubscribe();
      state.subscription = undefined;
    }
  }

  private clearTopics(): void {
    this.disposeTopicSubscriptions();
    this.topics.clear();
  }

  private async stopForKillSwitch(): Promise<void> {
    const closing = this.client;
    const revision = ++this.identityRevision;
    if (!this.client && this.estado() === 'disabled') return;
    this.stopping = true;
    this.clearRetryTimer();
    this.disposeTopicSubscriptions();
    await this.deactivateClient();
    if (this.client !== closing || revision !== this.identityRevision) return;
    this.client = null;
    this.stopping = false;
    this.estado.set('disabled');
  }

  private async deactivateClient(): Promise<void> {
    if (!this.client?.active) return;
    try {
      await this.client.deactivate();
    } catch (error) {
      this.logTransportFailure();
      this.errores.next(error);
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
  }
}

function isRealtimeEventEnvelope(value: unknown): value is RealtimeEventEnvelope {
  if (!value || typeof value !== 'object') return false;
  const event = value as Partial<RealtimeEventEnvelope>;
  const payload = event.payload;
  return (
    typeof event.eventId === 'string' &&
    event.eventType === 'space-element.state.changed.v1' &&
    event.schemaVersion === 1 &&
    typeof event.occurredAt === 'string' &&
    typeof event.establishmentId === 'string' &&
    typeof event.aggregateVersion === 'number' &&
    Number.isInteger(event.aggregateVersion) &&
    event.aggregateVersion > 0 &&
    !!payload &&
    typeof payload === 'object' &&
    typeof payload.spaceElementId === 'string' &&
    isState(payload.state) &&
    (payload.previousState === undefined || isState(payload.previousState))
  );
}

function isState(value: unknown): value is SpaceElementState {
  return (
    value === 'AVAILABLE' ||
    value === 'OCCUPIED' ||
    value === 'RESERVED' ||
    value === 'CLEANING' ||
    value === 'OUT_OF_SERVICE'
  );
}

function isReservationCreatedEvent(value: unknown): value is ReservationCreatedEvent {
  if (typeof value !== 'object' || value === null) return false;
  const event = value as Partial<ReservationCreatedEvent>;
  return (
    (event.eventType === 'reservation.created.v1' ||
      event.eventType === 'reservation.updated.v1') &&
    event.schemaVersion === 1 &&
    typeof event.eventId === 'string' &&
    typeof event.establishmentId === 'string'
  );
}

function isReservationPaymentEvent(value: unknown): value is ReservationPaymentEvent {
  if (!value || typeof value !== 'object') return false;
  const event = value as Partial<ReservationPaymentEvent>;
  return (
    typeof event.eventId === 'string' &&
    typeof event.occurredAt === 'string' &&
    !Number.isNaN(Date.parse(event.occurredAt)) &&
    event.schemaVersion === 1 &&
    (event.eventType === 'payment.status.changed' ||
      event.eventType === 'reservation.checked_in') &&
    typeof event.establishmentId === 'string' &&
    typeof event.reservationId === 'string' &&
    typeof event.paymentId === 'string' &&
    typeof event.status === 'string' &&
    [
      'PENDING',
      'PENDING_MANUAL_VERIFICATION',
      'CONFIRMED',
      'FAILED',
      'EXPIRED',
      'CANCELLED',
      'RECONCILIATION_REQUIRED',
    ].includes(event.status)
  );
}
