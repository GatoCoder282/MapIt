import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type ManagedReservation, ReservationsService } from '@mapit/api-client';
import { of, Subject, throwError } from 'rxjs';
import { OperationalMapData } from '../../../core/operational-map-data';
import { ReservationDetailsStore } from './reservation-details-store';
import { SpaceMonitorStore } from './space-monitor-store';

describe('ReservationDetailsStore', () => {
  const now = signal(Date.parse('2026-11-30T15:00:00Z'));
  const selectedId = signal<string | null>('table');
  const get = vi.fn();
  const act = vi.fn();
  const update = vi.fn();
  const refresh = vi.fn();
  let value: ManagedReservation;
  let store: ReservationDetailsStore;

  beforeEach(() => {
    vi.resetAllMocks();
    now.set(Date.parse('2026-11-30T15:00:00Z'));
    selectedId.set('table');
    value = {
      internal: true,
      canCheckIn: true,
      updatedAt: '2026-11-30T14:00:00Z',
      reservation: {
        id: 'booking',
        establishmentId: 'venue',
        personId: 'person',
        spaceElementIds: new Set(['table']),
        startsAt: '2026-11-30T16:00:00Z',
        endsAt: '2026-11-30T17:30:00Z',
        status: 'CREATED',
        createdAt: '2026-11-30T14:00:00Z',
        createdBy: 'operator',
        partySize: 2,
        notes: 'Ventana',
      },
    };
    get.mockImplementation(() => of(value));
    TestBed.configureTestingModule({
      providers: [
        ReservationDetailsStore,
        {
          provide: ReservationsService,
          useValue: {
            getReservationDetails: get,
            actOnReservation: act,
            updateReservationDetails: update,
          },
        },
        {
          provide: SpaceMonitorStore,
          useValue: {
            selectedId,
            selected: () => ({ type: 'TABLE', capacity: 4 }),
            establishment: () => ({ id: 'venue', timezone: 'America/La_Paz' }),
          },
        },
        { provide: OperationalMapData, useValue: { now, refresh } },
      ],
    });
    store = TestBed.inject(ReservationDetailsStore);
    store.load('booking');
  });

  it('requires acceptance and the arrival window, blocks duplicate writes and refreshes authoritative data', () => {
    expect(store.upcoming()).toBe(true);
    expect(store.canArrive()).toBe(false);
    const response = new Subject<ManagedReservation>();
    act.mockReturnValue(response);
    store.act('CHECK_IN');
    expect(act).not.toHaveBeenCalled();
    store.act('CONFIRM');
    store.act('CONFIRM');
    expect(act).toHaveBeenCalledOnce();
    expect(store.busy()).toBe(true);
    response.next({ ...value, reservation: { ...value.reservation, status: 'CONFIRMED' } });
    response.complete();
    expect(refresh).toHaveBeenCalledOnce();
    expect(store.busy()).toBe(false);
    expect(store.canArrive()).toBe(false);
    now.set(Date.parse('2026-11-30T15:30:00Z'));
    expect(store.canArrive()).toBe(true);
    now.set(Date.parse('2026-11-30T17:30:00Z'));
    expect(store.canArrive()).toBe(false);
  });

  it('edits in venue time, validates capacity, and preserves the draft after conflict', () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    store.edit();
    expect(store.draft()).toMatchObject({ date: '2026-11-30', time: '12:00', people: 2 });
    store.update('people', 5);
    expect(store.canSave()).toBe(false);
    store.update('people', 3);
    store.update('notes', 'Sin globos');
    store.save();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        reservationUpdateRequest: {
          expectedUpdatedAt: value.updatedAt,
          startsAt: '2026-11-30T16:00:00.000Z',
          endsAt: '2026-11-30T17:30:00.000Z',
          partySize: 3,
          notes: 'Sin globos',
        },
      }),
    );
    expect(store.editing()).toBe(true);
    expect(store.draft().notes).toBe('Sin globos');
    expect(store.failed()).toBe(true);
    expect(store.busy()).toBe(false);
  });

  it('does not expose a response from an old selection or allow mutation of public reservations', () => {
    const pending = new Subject<ManagedReservation>();
    get.mockReturnValue(pending);
    store.load('other');
    selectedId.set('other-table');
    pending.next(value);
    expect(store.detail()).toBeNull();
    get.mockReturnValue(of({ ...value, internal: false }));
    store.load('public');
    expect(store.manageable()).toBe(false);
    store.act('CANCEL');
    expect(act).not.toHaveBeenCalled();
  });
});
