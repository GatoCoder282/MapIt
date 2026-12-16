import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagService } from '@mapit/feature-flags';
import { Client, type IFrame, type IMessage } from '@stomp/stompjs';
import { PublicRuntimeConfig } from '../../../core/runtime-config';
import { PublicAvailabilityRealtime } from './public-availability-realtime';

describe('PublicAvailabilityRealtime', () => {
  const scope = {
    tenantSlug: 'tenant-a',
    establishmentSlug: 'venue-a',
    establishmentId: '10000000-0000-0000-0000-000000000001',
  };
  const websocket = signal(true);
  let realtime: PublicAvailabilityRealtime;

  beforeEach(() => {
    websocket.set(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagService, useValue: { isEnabled: () => websocket } },
        {
          provide: PublicRuntimeConfig,
          useValue: { config: () => ({ wsUrl: 'ws://localhost/ws' }) },
        },
      ],
    });
    realtime = TestBed.inject(PublicAvailabilityRealtime);
  });

  afterEach(() => vi.restoreAllMocks());

  it('suscribe al topic propio, refresca al conectar y valida cada evento', () => {
    const activated: Client[] = [];
    vi.spyOn(Client.prototype, 'activate').mockImplementation(function (this: Client) {
      activated.push(this);
    });
    const deactivate = vi.spyOn(Client.prototype, 'deactivate').mockResolvedValue(undefined);
    let receive: ((message: IMessage) => void) | undefined;
    const subscribe = vi
      .spyOn(Client.prototype, 'subscribe')
      .mockImplementation((_destination: string, callback: (message: IMessage) => void) => {
        receive = callback;
        return { id: 'availability', unsubscribe: vi.fn() };
      });
    const changed = vi.fn();
    const stop = realtime.watch(scope, changed);
    TestBed.tick();

    expect(activated).toHaveLength(1);
    const client = activated[0]!;
    const connected: IFrame = {
      command: 'CONNECTED',
      headers: {},
      isBinaryBody: false,
      body: '',
      binaryBody: new Uint8Array(),
    };
    client.onConnect(connected);
    expect(subscribe).toHaveBeenCalledWith(
      '/topic/establishments/' + scope.establishmentId + '/availability',
      expect.any(Function),
    );
    expect(changed).toHaveBeenCalledTimes(1);

    receive?.({
      ...connected,
      ack: vi.fn(),
      nack: vi.fn(),
      body: JSON.stringify({
        eventType: 'availability.changed.v1',
        establishmentId: scope.establishmentId,
      }),
    });
    receive?.({
      ...connected,
      ack: vi.fn(),
      nack: vi.fn(),
      body: JSON.stringify({
        eventType: 'availability.changed.v1',
        establishmentId: '20000000-0000-0000-0000-000000000002',
      }),
    });
    expect(changed).toHaveBeenCalledTimes(2);

    client.onConnect(connected);
    expect(changed).toHaveBeenCalledTimes(3);
    stop();
    expect(deactivate).toHaveBeenCalled();
  });

  it('no abre socket con el kill switch apagado', () => {
    const activate = vi.spyOn(Client.prototype, 'activate').mockImplementation(() => undefined);
    vi.spyOn(Client.prototype, 'deactivate').mockResolvedValue(undefined);
    websocket.set(false);

    realtime.watch(scope, vi.fn());
    TestBed.tick();

    expect(activate).not.toHaveBeenCalled();
  });
});
