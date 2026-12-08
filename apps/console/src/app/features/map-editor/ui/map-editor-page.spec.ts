import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagService } from '@mapit/feature-flags';
import {
  MAP_ENGINE,
  type MapEnginePort,
  type MapLayout,
  type SpaceElement,
} from '@mapit/map-engine';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EstablishmentContext } from '../../../core/establishment-context';
import { SpacesStore } from '../../../core/establishment-structure/spaces-store';
import { StructureEditorContext } from '../../../core/structure-editor-context';
import { MapEditorStore } from '../model/map-editor-store';
import { MapEditorPageComponent } from './map-editor-page';

const element: SpaceElement = {
  id: 'el-1',
  type: 'TABLE',
  label: 'Mesa 01',
  capacity: 4,
  position: { x: 40, y: 60 },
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
  elements: [element],
  schemaVersion: 1,
};

function createFakePort(fitToViewport: ReturnType<typeof vi.fn>): MapEnginePort {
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
    fitToViewport,
    zoomBy: vi.fn(),
    setPanning: vi.fn(),
    setGridVisible: vi.fn(),
    setLayoutFinish: vi.fn(),
    furniturePreview: () => null,
    destroy: vi.fn(),
    onDragEnd: vi.fn(),
    onRotateEnd: vi.fn(),
    onResizeEnd: vi.fn(),
    onElementClick: vi.fn(),
    onDragMove: vi.fn(),
    onDragStart: vi.fn(),
    onExternalDrop: vi.fn(),
  };
}

describe('MapEditorPageComponent responsive panels and state preservation', () => {
  let port: MapEnginePort;
  let fitToViewportSpy: ReturnType<typeof vi.fn>;
  let selectedId: ReturnType<typeof signal<string | null>>;
  let floors: ReturnType<
    typeof signal<Array<{ id: string; name: string; canvasWidth: number; canvasHeight: number }>>
  >;
  let selectedFloorId: ReturnType<typeof signal<string | null>>;

  function mockCompactViewport(compact: boolean): void {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: compact && query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }));
  }

  async function setup(compact: boolean) {
    mockCompactViewport(compact);
    fitToViewportSpy = vi.fn();
    port = createFakePort(fitToViewportSpy);
    selectedId = signal<string | null>(null);
    floors = signal([{ id: 'floor-1', name: 'Piso 1', canvasWidth: 800, canvasHeight: 600 }]);
    selectedFloorId = signal<string | null>('floor-1');

    const fakeEditorStore = {
      floors,
      selectedFloorId,
      sectorId: signal<string | null>('sector-1'),
      floorLayouts: signal({}),
      floorCanvas: signal(false),
      layout: signal(baseLayout),
      elements: signal([element]),
      templates: signal([]),
      sectorSize: signal({ width: 800, height: 600 }),
      appearance: signal({ elements: {} }),
      selectedId,
      selectedElement: () => (selectedId() === element.id ? element : null),
      selectedMetadata: () =>
        selectedId() === element.id ? { label: 'Mesa 01', capacity: 4 } : null,
      selectedElementPosition: signal(null),
      metadataError: signal<string | null>(null),
      loading: signal(false),
      busy: signal(false),
      saving: signal(false),
      dirty: signal(false),
      error: signal<string | null>(null),
      conflict: signal(false),
      canEdit: signal(true),
      canEditMetadata: signal(true),
      canUndo: signal(false),
      canRedo: signal(false),
      canPaste: signal(false),
      openRoute: vi.fn(),
      loadFloorZones: vi.fn(),
      loadTemplates: vi.fn(),
      selectElement: vi.fn((id: string | null) => selectedId.set(id)),
      selectFloor: vi.fn(),
      prepareFloorCanvas: vi.fn(),
      reloadSector: vi.fn(),
      updateElementPositionLocal: vi.fn(),
      dragElement: vi.fn(),
      resizeElement: vi.fn(),
      createElementFromDrop: vi.fn(),
      updateAppearance: vi.fn(),
      saveFloorDimensions: vi.fn(),
      saveElementMetadata: vi.fn(),
      clearElementMetadata: vi.fn(),
      confirmDeleteElement: vi.fn(),
      saveChanges: vi.fn().mockResolvedValue(true),
      discardChanges: vi.fn().mockReturnValue(true),
      copySelectedElement: vi.fn().mockReturnValue(true),
      pasteElement: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      saveAsTemplate: vi.fn(),
    };

    const fakeSpacesStore = {
      floors,
      establishmentType: signal('RESTAURANT'),
      sectorsByFloor: signal({}),
      sectorsByFloorId: () => [],
      sectorsLoading: () => false,
      loading: signal(false),
      saving: signal(false),
      busy: signal(false),
      dirty: signal(false),
      error: signal<string | null>(null),
      isEditingFloor: signal(false),
      isEditingSector: signal(false),
      floorDraft: signal({ name: '' }),
      sectorDraft: signal({ name: '', capacity: null }),
      loadEstablishmentType: vi.fn(),
      loadFloors: vi.fn(),
      loadSectors: vi.fn(),
      loadSectorsByFloor: vi.fn(),
      reorderFloors: vi.fn(),
      removeFloor: vi.fn(),
      removeSector: vi.fn(),
      startNewFloor: vi.fn(),
      startNewSector: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [MapEditorPageComponent],
      providers: [
        provideRouter([]),
        { provide: MAP_ENGINE, useValue: port },
        { provide: FeatureFlagService, useValue: { isEnabled: () => signal(true) } },
        {
          provide: EstablishmentContext,
          useValue: {
            active: signal({ id: 'venue-1', name: 'Sede Centro', timezone: 'America/La_Paz' }),
            status: signal('ready'),
          },
        },
        { provide: SpacesStore, useValue: fakeSpacesStore },
      ],
    })
      .overrideComponent(MapEditorPageComponent, {
        set: {
          providers: [
            { provide: MapEditorStore, useValue: fakeEditorStore },
            StructureEditorContext,
          ],
        },
      })
      .compileComponents();
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('starts with collapsible panels closed on mobile when a floor exists and keeps onboarding open when none exists', async () => {
    await setup(true);
    const fixture = TestBed.createComponent(MapEditorPageComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const structureToggle = root.querySelector<HTMLButtonElement>(
      '[data-testid="map-toggle-structure"]',
    )!;
    const propertiesToggle = root.querySelector<HTMLButtonElement>(
      '[data-testid="map-toggle-properties"]',
    )!;
    expect(structureToggle.getAttribute('aria-expanded')).toBe('false');
    expect(propertiesToggle.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#map-structure-panel')?.classList.contains('is-collapsed')).toBe(
      true,
    );

    // Without floors, structure panel stays visible for first-floor onboarding.
    floors.set([]);
    selectedFloorId.set(null);
    fixture.detectChanges();
    expect(root.querySelector('#map-structure-panel')?.classList.contains('is-collapsed')).toBe(
      false,
    );
  });

  it('preserves selected element and unsaved form draft when collapsing and expanding panels', async () => {
    await setup(false);
    const fixture = TestBed.createComponent(MapEditorPageComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    // Open elements tab and select element row.
    root.querySelector<HTMLButtonElement>('[data-testid="map-elements-tab"]')!.click();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[data-testid="map-element-row"]')!.click();
    fixture.detectChanges();

    const labelInput = root.querySelector<HTMLInputElement>(
      '[data-testid="element-metadata-label"]',
    )!;
    labelInput.value = 'Mesa VIP Borrador';
    labelInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Collapse both panels and expand them again.
    const structureToggle = root.querySelector<HTMLButtonElement>(
      '[data-testid="map-toggle-structure"]',
    )!;
    const propertiesToggle = root.querySelector<HTMLButtonElement>(
      '[data-testid="map-toggle-properties"]',
    )!;
    structureToggle.click();
    propertiesToggle.click();
    fixture.detectChanges();
    expect(structureToggle.getAttribute('aria-expanded')).toBe('false');
    expect(propertiesToggle.getAttribute('aria-expanded')).toBe('false');

    structureToggle.click();
    propertiesToggle.click();
    fixture.detectChanges();
    expect(selectedId()).toBe(element.id);
    expect(
      root.querySelector<HTMLInputElement>('[data-testid="element-metadata-label"]')?.value,
    ).toBe('Mesa VIP Borrador');
  });

  it('refits the canvas after rendering when toggling preview mode', async () => {
    await setup(false);
    const fixture = TestBed.createComponent(MapEditorPageComponent);
    fixture.detectChanges();
    fitToViewportSpy.mockClear();

    const root = fixture.nativeElement as HTMLElement;
    const previewButton = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (btn) => btn.textContent?.includes('Vista previa'),
    )!;
    previewButton.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fitToViewportSpy).toHaveBeenCalledTimes(1);
  });
});
