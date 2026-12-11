import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type ManagedReservation, ReservationsService } from '@mapit/api-client';
import { finalize, type Observable } from 'rxjs';
import { establishmentInstant, establishmentWallTime } from '../../../core/establishment-time';
import { OperationalMapData, QUICK_RESERVATION_MINUTES } from '../../../core/operational-map-data';
import { STRINGS } from '../../../core/strings';
import { SpaceMonitorStore } from './space-monitor-store';

type Draft = { date: string; time: string; people: number; notes: string };
type Action = 'CONFIRM' | 'CANCEL' | 'CHECK_IN';

@Injectable()
export class ReservationDetailsStore {
  private readonly api = inject(ReservationsService);
  private readonly monitor = inject(SpaceMonitorStore);
  private readonly data = inject(OperationalMapData);
  private readonly destroyRef = inject(DestroyRef);
  private readonly strings = STRINGS.spaces.editor.monitor.reservationDetails;
  private readonly scope = computed(() => {
    const venue = this.monitor.establishment()?.id;
    const element = this.monitor.selectedId();
    return venue && element ? `${venue}:${element}` : null;
  });
  private readonly loaded = signal<{ scope: string; value: ManagedReservation } | null>(null);
  readonly detail = computed(() => {
    const loaded = this.loaded();
    return loaded?.scope === this.scope() ? loaded.value : null;
  });
  readonly loading = linkedSignal({ source: this.scope, computation: () => false });
  readonly busy = signal(false);
  readonly editing = linkedSignal({ source: this.scope, computation: () => false });
  readonly dirty = computed(() => this.editing());
  readonly message = linkedSignal({ source: this.scope, computation: (): string | null => null });
  readonly failed = linkedSignal({ source: this.scope, computation: () => false });
  private readonly fields = signal<Draft>({ date: '', time: '', people: 1, notes: '' });
  readonly draft = this.fields.asReadonly();
  readonly timezone = computed(() => this.monitor.establishment()?.timezone);
  readonly capacity = computed(() => this.monitor.selected()?.capacity ?? 0);
  readonly upcoming = computed(
    () => Date.parse(this.detail()?.reservation.startsAt ?? '') > this.data.now(),
  );
  readonly manageable = computed(() => {
    const detail = this.detail();
    return (
      !!detail?.internal &&
      ['CREATED', 'CONFIRMED'].includes(detail.reservation.status) &&
      Date.parse(detail.reservation.endsAt) > this.data.now()
    );
  });
  readonly canEdit = computed(
    () =>
      this.manageable() &&
      [...(this.detail()?.reservation.spaceElementIds ?? [])].length === 1 &&
      this.monitor.selected()?.type === 'TABLE',
  );
  readonly canArrive = computed(() => {
    const detail = this.detail();
    return (
      this.manageable() &&
      detail?.canCheckIn === true &&
      detail.reservation.status === 'CONFIRMED' &&
      this.data.now() >= Date.parse(detail.reservation.startsAt) - 30 * 60_000
    );
  });
  private readonly updateRequest = computed(() => {
    const detail = this.detail();
    const timezone = this.timezone();
    const { date, time, people, notes } = this.fields();
    if (
      !detail ||
      !timezone ||
      !Number.isSafeInteger(people) ||
      people < 1 ||
      people > (this.monitor.selected()?.capacity ?? 0) ||
      notes.length > 1000
    )
      return null;
    const startsAt = establishmentInstant(`${date}T${time}`, timezone);
    if (!startsAt || Date.parse(startsAt) <= this.data.now()) return null;
    return {
      expectedUpdatedAt: detail.updatedAt,
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + QUICK_RESERVATION_MINUTES * 60_000).toISOString(),
      partySize: people,
      notes: notes.trim(),
    };
  });
  readonly canSave = computed(
    () => this.canEdit() && this.editing() && !this.busy() && !!this.updateRequest(),
  );
  private sequence = 0;
  private requestedId = '';

  retry(): void {
    if (this.requestedId) this.load(this.requestedId);
  }

  load(id: string): void {
    const establishmentId = this.monitor.establishment()?.id;
    const scope = this.scope();
    if (!establishmentId || !scope || this.busy()) return;
    this.requestedId = id;
    const sequence = ++this.sequence;
    this.loaded.set(null);
    this.loading.set(true);
    this.message.set(null);
    this.failed.set(false);
    this.api
      .getReservationDetails({ establishmentId, reservationId: id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (value) => {
          if (scope !== this.scope() || sequence !== this.sequence) return;
          this.loaded.set({ scope, value });
          this.loading.set(false);
          this.editing.set(false);
        },
        error: () => {
          if (scope !== this.scope() || sequence !== this.sequence) return;
          this.loading.set(false);
          this.failed.set(true);
          this.message.set(this.strings.loadError);
        },
      });
  }

  edit(): void {
    const reservation = this.detail()?.reservation;
    const timezone = this.timezone();
    if (!reservation || !timezone || !this.canEdit() || this.busy()) return;
    const local = establishmentWallTime(reservation.startsAt, timezone);
    if (!local) return;
    this.fields.set({
      date: local.slice(0, 10),
      time: local.slice(11),
      people: reservation.partySize ?? 1,
      notes: reservation.notes ?? '',
    });
    this.editing.set(true);
    this.message.set(null);
  }

  update<K extends keyof Draft>(key: K, value: Draft[K]): void {
    if (!this.busy()) this.fields.update((draft) => ({ ...draft, [key]: value }));
  }

  discard(): void {
    if (!this.busy()) this.editing.set(false);
  }

  save(): void {
    const request = this.updateRequest();
    const detail = this.detail();
    if (!request || !detail || !this.canSave()) return;
    this.mutate(
      this.api.updateReservationDetails({
        establishmentId: detail.reservation.establishmentId,
        reservationId: detail.reservation.id,
        reservationUpdateRequest: request,
      }),
    );
  }

  act(action: Action): void {
    const detail = this.detail();
    if (
      !detail ||
      !this.manageable() ||
      this.busy() ||
      this.editing() ||
      (action === 'CONFIRM' && detail.reservation.status !== 'CREATED') ||
      (action === 'CHECK_IN' && !this.canArrive())
    )
      return;
    this.mutate(
      this.api.actOnReservation({
        establishmentId: detail.reservation.establishmentId,
        reservationId: detail.reservation.id,
        actOnReservationRequest: { action, expectedUpdatedAt: detail.updatedAt },
      }),
    );
  }

  private mutate(request: Observable<ManagedReservation>): void {
    const scope = this.scope();
    if (!scope) return;
    this.busy.set(true);
    this.message.set(null);
    this.failed.set(false);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (value) => {
          this.data.refresh();
          if (scope !== this.scope()) return;
          this.loaded.set({ scope, value });
          this.editing.set(false);
          this.message.set(this.strings.saved);
        },
        error: (error: unknown) => {
          this.data.refresh();
          if (scope !== this.scope()) return;
          this.failed.set(true);
          this.message.set(
            error instanceof HttpErrorResponse && error.status === 409
              ? this.strings.conflict
              : this.strings.saveError,
          );
        },
      });
  }
}
