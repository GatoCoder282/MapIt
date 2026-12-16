import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthSession } from '@mapit/auth';
import { FeatureFlagService } from '@mapit/feature-flags';
import { provideI18n } from '@mapit/i18n';
import {
  MAP_ENGINE,
  type MapEnginePort,
  type MapLayout,
  type SpaceElement,
} from '@mapit/map-engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QuickReservationStore } from '../model/quick-reservation-store';
import { ReservationDetailsStore } from '../model/reservation-details-store';
import { SpaceMonitorStore } from '../model/space-monitor-store';
import { SpaceMonitor } from './space-monitor';

const tableElement: SpaceElement = {
  id: 'table-1',
  type: 'TABLE',
  label: 'Mesa 01',
  capacity: 4,
  position: { x: 80, y: 80 },
  size: { width: 100, height: 100 },
  rotation: 0,
  state: 'AVAILABLE',
  reservable: true,
  attributes: {},
};

const baseLayout: MapLayout = {
  floorId: 'floor-1',
  name: 'Salón',
  size: { width: 800, height: 600 },
  elements: [tableElement],
  schemaVersion: 1,
};

function createFakePort(): MapEnginePort & {
  fitToViewport: ReturnType<typeof vi.fn>;
  zoomBy: ReturnType<typeof vi.fn>;
  setPanning: ReturnType<typeof vi.fn>;
  setSelectedElement: ReturnType<typeof vi.fn>;
} {
  return {
    mount: vi.fn(),
    selectedElement: signal(null),
    setSelectedElement: vi.fn(),
    layout: signal(baseLayout),
    setElementState: vi.fn(),
    load: vi.fn(),
    exportLayout: () => baseLayout,
    setEditable: vi.fn(),
    zoom: signal(1),
    fitToViewport: vi.fn(),
    zoomBy: vi.fn(),
    setPanning: vi.fn(),
    setGridVisible: vi.fn(),
    setOperationalDisplay: vi.fn(),
    destroy: vi.fn(),
    onDragEnd: vi.fn(),
    onRotateEnd: vi.fn(),
    onResizeEnd: vi.fn(),
    onElementClick: vi.fn(),
    onDragMove: vi.fn(),
    onDragStart: vi.fn(),
  };
}

describe('SpaceMonitor responsive UI and accessibility', () => {
  let port: ReturnType<typeof createFakePort>;
  let selectedId: ReturnType<typeof signal<string | null>>;
  let canEdit: ReturnType<typeof signal<boolean>>;
  let userRole: ReturnType<typeof signal<'ADMIN' | 'STAFF'>>;

  beforeEach(async () => {
    port = createFakePort();
    selectedId = signal<string | null>(tableElement.id);
    canEdit = signal(true);
    userRole = signal<'ADMIN' | 'STAFF'>('ADMIN');

    const fakeMonitorStore = {
      establishment: signal({
        id: 'venue-1',
        name: 'Sede Centro',
        timezone: 'America/La_Paz',
        canCheckIn: true,
      }),
      connection: signal('connected'),
      floors: signal([{ id: 'floor-1', name: 'Piso 1' }]),
      floorId: signal('floor-1'),
      sectors: signal([{ id: 'sector-1', name: 'Salón' }]),
      sector: signal({ id: 'sector-1', name: 'Salón' }),
      layout: signal(baseLayout),
      counts: signal({
        AVAILABLE: 1,
        OCCUPIED: 0,
        RESERVED: 0,
        CLEANING: 0,
        OUT_OF_SERVICE: 0,
      }),
      loading: signal(false),
      error: signal(false),
      selectedId,
      selected: () => (selectedId() === tableElement.id ? tableElement : undefined),
      selectedReservation: signal(undefined),
      reservationFor: () => undefined,
      incidents: signal([]),
      incidentsStatus: signal('ready'),
      canEdit,
      canUpdateState: signal(true),
      stateUpdating: signal(false),
      stateError: signal(false),
      quickMinutes: 90,
      preparationMinutes: 15,
      quickDate: signal(''),
      quickTime: signal(''),
      quickPeople: signal(2),
      quickStatus: signal('idle'),
      quickResults: signal([]),
      selectFloor: vi.fn(),
      selectSector: vi.fn(),
      retry: vi.fn(),
      locate: vi.fn(),
      searchQuick: vi.fn(),
      findAlternative: vi.fn(),
      updateSelectedState: vi.fn(),
      updateIncidentState: vi.fn(),
    };

    const fakeQuickStore = {
      scope: signal(null),
      busy: signal(false),
      dirty: signal(false),
      prefill: vi.fn(),
      reset: vi.fn(),
    };

    const fakeReservationDetailsStore = {
      busy: signal(false),
      editing: signal(false),
      dirty: signal(false),
      discard: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SpaceMonitor],
      providers: [
        provideRouter([]),
        provideI18n(),
        { provide: MAP_ENGINE, useValue: port },
        {
          provide: AuthSession,
          useValue: { user: () => ({ id: 'u-1', role: userRole(), tenantId: 't-1' }) },
        },
        {
          provide: FeatureFlagService,
          useValue: { isEnabled: () => signal(true) },
        },
      ],
    })
      .overrideComponent(SpaceMonitor, {
        set: {
          providers: [
            { provide: SpaceMonitorStore, useValue: fakeMonitorStore },
            { provide: QuickReservationStore, useValue: fakeQuickStore },
            { provide: ReservationDetailsStore, useValue: fakeReservationDetailsStore },
          ],
        },
      })
      .compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('toggles the options panel without losing selection and closes cleanly on Escape', () => {
    const fixture = TestBed.createComponent(SpaceMonitor);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const toggle = root.querySelector<HTMLButtonElement>('.panel-toggle')!;
    const sideSlot = root.querySelector<HTMLElement>('.side-slot')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(sideSlot.hasAttribute('inert')).toBe(true);

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(sideSlot.hasAttribute('inert')).toBe(false);
    expect(root.querySelector('#map-panel-table h2')?.textContent?.trim()).toBe('Mesa 01');

    const opsTab = root.querySelector<HTMLButtonElement>('#map-tab-operations')!;
    opsTab.click();
    fixture.detectChanges();
    expect(opsTab.getAttribute('aria-selected')).toBe('true');

    opsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(selectedId()).toBe(tableElement.id);
  });

  it('clamps keyboard inspection preview inside narrow mobile canvas dimensions', () => {
    const fixture = TestBed.createComponent(SpaceMonitor);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const hostEl = root.querySelector<HTMLElement>('.host')!;
    Object.defineProperty(hostEl, 'clientWidth', { configurable: true, value: 300 });
    Object.defineProperty(hostEl, 'clientHeight', { configurable: true, value: 260 });

    hostEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();

    const preview = root.querySelector<HTMLElement>('[data-testid="monitor-preview"]')!;
    expect(preview).not.toBeNull();
    const left = Number.parseFloat(preview.style.left);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left + 256).toBeLessThanOrEqual(300 - 8);
  });

  it('hides the editor navigation link when the user role cannot edit', () => {
    canEdit.set(false);
    userRole.set('STAFF');
    const fixture = TestBed.createComponent(SpaceMonitor);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.edit-link')).toBeNull();
  });
});
