/* eslint-disable no-restricted-imports */
import type Konva from 'konva';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapLayout, SpaceElement } from '../../map-layout.model';
import { KonvaMapEngine } from './konva-map-engine';

const element: SpaceElement = {
  id: 'table-1',
  type: 'TABLE',
  label: 'Mesa 1',
  position: { x: 20, y: 20 },
  size: { width: 80, height: 80 },
  rotation: 0,
  state: 'AVAILABLE',
  availability: 'RESERVED',
  capacity: null,
  reservable: true,
  attributes: {},
};
const layout: MapLayout = {
  floorId: 'floor-1',
  name: 'Piso',
  size: { width: 400, height: 300 },
  elements: [element],
  schemaVersion: 1,
};

describe('KonvaMapEngine', () => {
  let engine: KonvaMapEngine;
  let host: HTMLDivElement;

  const layer = () => engine['elementsLayer']!;
  const node = (id = 'table-1') => layer().findOne<Konva.Group>(`#${id}`)!;

  beforeEach(() => {
    const context = new Proxy(
      {
        canvas: null as HTMLCanvasElement | null,
        measureText: () => ({ width: 30 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        createPattern: () => ({}),
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
        getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      },
      {
        get(target, key) {
          return (Reflect.get(target, key) as unknown) ?? (() => {});
        },
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      context.canvas = this;
      return context as unknown as CanvasRenderingContext2D;
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    TestBed.configureTestingModule({});
    engine = TestBed.inject(KonvaMapEngine);
    host = document.createElement('div');
    document.body.append(host);
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      top: 0,
      left: 0,
      right: 400,
      bottom: 300,
      toJSON: () => ({}),
    });
  });

  it('renders the oval table model with rounded geometry and six seats', () => {
    engine.mount(host, {
      ...layout,
      elements: [
        { ...element, size: { width: 160, height: 100 }, attributes: { finishVariant: 'oval' } },
      ],
    });
    engine.setLayoutFinish(true);
    expect(node().findOne<Konva.Rect>('.shape')!.cornerRadius()).toBe(50);
    const artwork = node().findOne<Konva.Group>('.operational-art')!;
    expect(artwork.getChildren().filter((child) => child.getClassName() === 'Group')).toHaveLength(
      6,
    );
  });

  it('draws the configured table furniture when public availability is present', () => {
    engine.mount(host, {
      ...layout,
      elements: [
        {
          ...element,
          availability: 'AVAILABLE',
          attributes: { finishVariant: 'oval', finishColor: '#ff0000' },
        },
      ],
    });

    const artwork = node().findOne<Konva.Group>('.operational-art')!;
    expect(artwork).toBeDefined();
    expect(artwork.getChildren().filter((child) => child.getClassName() === 'Group')).toHaveLength(
      6,
    );
    expect(node().findOne('.table-fallback')).toBe(artwork);
  });

  it('keeps the availability stroke on top of the operational public map', () => {
    engine.mount(host, {
      ...layout,
      elements: [{ ...element, availability: 'RESERVED' }],
    });
    engine.setOperationalDisplay(true);

    const shape = node().findOne<Konva.Rect>('.shape')!;
    expect(shape.stroke()).toBe('#d97706');
    expect(shape.strokeWidth()).toBe(3);
    expect(node().findOne('.table-fallback')).toBeDefined();
  });

  it('paints the configured room finish in the public sector view', () => {
    engine.mount(host, {
      ...layout,
      appearance: { floorColor: '#312e81', wallColor: '#111827', floorPattern: 'plain' },
    });

    const background = engine['layer']!.getChildren()[0] as Konva.Group;
    expect(background.getClassName()).toBe('Group');
    expect((background.getChildren()[0] as Konva.Rect).fill()).toBe('#312e81');
    expect(engine['layer']!.findOne('.sector-border')).toBeUndefined();
  });

  it('uses the public availability color for the element stroke', () => {
    engine.mount(host, {
      ...layout,
      elements: [{ ...element, availability: 'AVAILABLE' }],
    });
    const shape = node().findOne<Konva.Rect>('.shape')!;
    expect(shape.stroke()).toBe('#059669');
    expect(shape.strokeWidth()).toBe(3);

    engine.load({
      ...layout,
      elements: [{ ...element, availability: 'RESERVED' }],
    });
    expect(shape.stroke()).toBe('#d97706');

    engine.load({
      ...layout,
      elements: [{ ...element, availability: 'UNAVAILABLE' }],
    });
    expect(shape.stroke()).toBe('#4b5563');
  });

  it('keeps the neutral editor stroke when public availability is absent', () => {
    const { availability: _availability, ...withoutAvailability } = element;
    engine.mount(host, { ...layout, elements: [withoutAvailability] });

    const shape = node().findOne<Konva.Rect>('.shape')!;
    expect(shape.stroke()).toBe('#94a3b8');
    expect(shape.strokeWidth()).toBe(1.5);
  });

  afterEach(() => {
    engine.destroy();
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('keeps model coordinates stable through fit, zoom and external drop', () => {
    const onDrop = vi.fn();
    engine.mount(host, layout);
    engine.onExternalDrop(onDrop);
    engine.fitToViewport({ min: 0.1, max: 2 });
    const center = { x: 200, y: 150 };
    expect(engine.viewportToModel(center)).toEqual(center);
    engine.zoomBy(3);
    expect(engine.zoom()).toBe(2);
    expect(engine.viewportToModel(center)).toEqual(center);
    const event = new MouseEvent('drop', { clientX: 120, clientY: 130, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { getData: () => 'base:TABLE' } });
    host.dispatchEvent(event);
    expect(onDrop).toHaveBeenCalledWith({ key: 'base:TABLE', x: 160, y: 140 });
    const table = node();
    const dragBound = table.dragBoundFunc();
    const limited = dragBound.call(table, { x: 600, y: 600 }, new Event('pointermove'));
    expect(engine.viewportToModel(limited)).toEqual({ x: 320, y: 220 });
    expect(engine.exportLayout()).toEqual(layout);
    engine.setPanning(true);
    expect(table.draggable()).toBe(false);
    engine.setPanning(false);
    expect(table.draggable()).toBe(true);
  });

  it('renders a separate shape and glyph for each operational state', () => {
    const { availability: _availability, ...operational } = element;
    engine.mount(host, { ...layout, elements: [operational] });
    engine.setOperationalDisplay(true);
    expect(node().findOne('.operational-art')).toBeDefined();
    expect(node().findOne('.state-marker')?.getAttr('state')).toBe('AVAILABLE');
    expect(node().findOne('.operational-label')?.getAttr('label')).toBe(operational.label);
    engine.load({ ...layout, elements: [{ ...operational, state: 'CLEANING' }] });
    expect(node().findOne('.state-marker')?.getAttr('state')).toBe('CLEANING');
    expect(node().findOne('.operational-label')?.getAttr('state')).toBe('CLEANING');
    engine.setOperationalDisplay(false);
    expect(node().findOne('.state-marker')).toBeUndefined();
    expect(node().findOne('.operational-label')).toBeUndefined();
    expect(node().findOne('.operational-art')).toBeUndefined();
  });

  it('reports viewport bounds for inspection without changing selection or geometry', () => {
    engine.mount(host, layout);
    engine.fitToViewport();
    engine.zoomBy(1.4);
    const shape = node().findOne<Konva.Rect>('.shape')!;
    const hit = vi.spyOn(layer(), 'getIntersection').mockReturnValue(shape);
    expect(engine.elementAtViewport({ x: 70, y: 80 })).toEqual({
      id: element.id,
      bounds: node().getClientRect({ skipShadow: true }),
    });
    expect(hit).toHaveBeenCalledWith({ x: 70, y: 80 });
    expect(engine.selectedElement()).toBeNull();
    expect(engine.exportLayout()).toEqual(layout);
    engine.setPanning(true);
    expect(engine.elementAtViewport({ x: 70, y: 80 })).toBeNull();
  });

  it('draws the editor finish and refreshes the capacity badge on the same element', () => {
    engine.mount(host, layout);
    engine.setLayoutFinish(true);
    expect(node().findOne('.operational-art')).toBeDefined();
    expect(node().findOne('.state-marker')).toBeUndefined();
    expect(node().findOne('.capacity-text')).toBeUndefined();
    engine.load({ ...layout, elements: [{ ...element, capacity: 4 }] });
    const capacity = () => node().findOne<Konva.Text>('.capacity-text');
    expect(capacity()?.text()).toBe('4');
    engine.load({ ...layout, elements: [{ ...element, capacity: 6 }] });
    expect(capacity()?.text()).toBe('6');
    engine.load(layout);
    expect(capacity()).toBeUndefined();
  });

  it('applies advanced label preferences without changing the operational element', () => {
    const table = { ...element, capacity: 4, attributes: { mapLabelStyle: 'outline' } };
    engine.mount(host, { ...layout, elements: [table] });
    engine.setLayoutFinish(true);
    expect(node().findOne('.editor-label-bg')).toBeDefined();
    engine.setSelectedElement(table.id);
    expect(node().findOne<Konva.Rect>('.pill-bg')?.fill()).toBe('#ffffff');

    const hidden = {
      ...table,
      attributes: { ...table.attributes, showMapName: false, showMapCapacity: false },
    };
    engine.load({ ...layout, elements: [hidden] });
    expect(node().findOne('.label')?.visible()).toBe(false);
    expect(node().findOne('.editor-label-bg')).toBeUndefined();
    expect(node().findOne('.name-pill')).toBeUndefined();
    expect(node().findOne('.capacity-text')).toBeUndefined();
    expect(engine.exportLayout().elements[0]).toMatchObject({ capacity: 4, state: 'AVAILABLE' });
  });

  it('renders the stored zone border, fill and label position while selected and in monitoring', () => {
    const zone: SpaceElement = {
      ...element,
      type: 'SECTOR_ZONE',
      reservable: false,
      capacity: null,
      attributes: {
        finishVariant: 'rounded',
        finishColor: '#93c5fd',
        fillOpacity: 50,
        cornerRadius: 18,
        zoneBorder: 'dashed',
        zoneBorderColor: '#388556',
        mapLabelPosition: 'top',
      },
    };
    engine.mount(host, { ...layout, elements: [zone] });
    engine.setLayoutFinish(true);
    engine.setSelectedElement(zone.id);
    const shape = node().findOne<Konva.Rect>('.shape')!;
    expect(shape.fill()).toBe('#93c5fd80');
    expect(shape.cornerRadius()).toBe(18);
    expect(shape.dash()).toEqual([7, 5]);
    expect(node().findOne('.label')?.getAttr('y')).toBe(8);
    engine.setSelectedElement(null);
    engine.setOperationalDisplay(true);
    expect(shape.stroke()).toBe('#388556');
    expect(engine.exportLayout().elements[0]?.position).toEqual(zone.position);
  });

  it('keeps readonly through mount and load, while programmatic selection does not click or edit', () => {
    const click = vi.fn();
    const drag = vi.fn();
    const rotate = vi.fn();
    const resize = vi.fn();
    engine.onElementClick(click);
    engine.onDragEnd(drag);
    engine.onRotateEnd(rotate);
    engine.onResizeEnd(resize);
    engine.setEditable(false);
    engine.mount(host, layout);
    engine.setSelectedElement('table-1');
    expect(engine.selectedElement()).toBe('table-1');
    expect(click).not.toHaveBeenCalled();
    expect(node().draggable()).toBe(false);
    expect(engine['transformer']!.visible()).toBe(false);
    expect(node().findOne<Konva.Rect>('.shape')!.fill()).toBe('#93c5fd');
    expect(engine.exportLayout().elements[0]?.state).toBe('AVAILABLE');
    const next = {
      ...layout,
      elements: [{ ...element, id: 'table-2', availability: 'UNAVAILABLE' as const }],
    };
    engine.load(next);
    expect(node('table-2').draggable()).toBe(false);
    engine.setSelectedElement('table-2');
    node('table-2').fire('dragstart');
    node('table-2').fire('dragend');
    engine['transformer']!.fire('transformend');
    expect([drag.mock.calls.length, rotate.mock.calls.length, resize.mock.calls.length]).toEqual([
      0, 0, 0,
    ]);
    expect(engine.exportLayout()).toEqual(next);
    engine.setSelectedElement('missing');
    expect(engine.selectedElement()).toBeNull();
    expect(node('table-2').findOne<Konva.Rect>('.shape')!.stroke()).toBe('#4b5563');
    engine.setElementState('table-2', 'OCCUPIED');
    expect(node('table-2').findOne<Konva.Rect>('.shape')!.stroke()).toBe('#4b5563');
    expect(engine.exportLayout().elements[0]?.availability).toBe('UNAVAILABLE');
    engine.setSelectedElement(null);
    engine.setEditable(true);
    expect(node('table-2').draggable()).toBe(true);
    engine.setSelectedElement('table-2');
    expect(engine['transformer']!.visible()).toBe(true);
    node('table-2').findOne<Konva.Rect>('.shape')!.fire('click', {}, true);
    expect(click).toHaveBeenCalledWith({ id: 'table-2' });
  });

  it('keeps floor sectors readonly on later loads, then restores editing and releases the host', () => {
    const sector = {
      id: 'sector-1',
      label: 'Sector',
      position: { x: 5, y: 5 },
      size: { width: 200, height: 150 },
      rotation: 0,
      children: [element],
    };
    const floor: MapLayout = {
      ...layout,
      kind: 'floor',
      elements: [],
      sectors: [sector],
    };
    const sectorDrag = vi.fn();
    const sectorRotate = vi.fn();
    const drop = vi.fn();
    engine.onSectorDragEnd?.(sectorDrag);
    engine.onSectorRotateEnd?.(sectorRotate);
    engine.onExternalDrop?.(drop);
    engine.mount(host, layout);
    engine.setEditable(false);
    engine.load(floor);
    expect(node('sector-1').draggable()).toBe(false);
    engine.load({ ...floor, sectors: [{ ...sector, id: 'sector-2' }] });
    expect(node('sector-2').draggable()).toBe(false);
    node('sector-2').findOne<Konva.Rect>('.shape')!.fire('click', {}, true);
    expect(engine['sectorTransformer']!.visible()).toBe(false);
    node('sector-2').fire('dragstart');
    node('sector-2').fire('dragend');
    engine['sectorTransformer']!.fire('transformend');
    expect(sectorDrag).not.toHaveBeenCalled();
    expect(sectorRotate).not.toHaveBeenCalled();
    engine.setEditable(true);
    expect(node('sector-2').draggable()).toBe(true);
    expect(engine['sectorTransformer']!.visible()).toBe(true);
    engine.destroy();
    host.dispatchEvent(new Event('drop'));
    expect(drop).not.toHaveBeenCalled();
    engine.destroy();
  });

  it('supports wheel zoom, two-finger touch pinch zoom, and preserves selection on resize', () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resizeCallback = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    let rect = { width: 400, height: 300 };
    vi.spyOn(host, 'getBoundingClientRect').mockImplementation(() => ({
      x: 0,
      y: 0,
      width: rect.width,
      height: rect.height,
      top: 0,
      left: 0,
      right: rect.width,
      bottom: rect.height,
      toJSON: () => ({}),
    }));

    engine.mount(host, layout);
    expect(host.style.touchAction).not.toBe('none');
    engine.fitToViewport({ min: 0.2, max: 3 });
    expect(host.style.touchAction).toBe('none');
    const fittedZoom = engine.zoom();
    engine.setSelectedElement(element.id);

    // Resize while fitted re-fits cleanly and preserves selection.
    rect = { width: 320, height: 240 };
    resizeCallback!([], {} as ResizeObserver);
    expect(engine.selectedElement()).toBe(element.id);
    expect(engine.zoom()).toBeLessThan(fittedZoom);

    // Wheel zoom in and out.
    const beforeWheel = engine.zoom();
    const wheelIn = new WheelEvent('wheel', {
      clientX: 160,
      clientY: 120,
      deltaY: -120,
      cancelable: true,
    });
    host.dispatchEvent(wheelIn);
    expect(wheelIn.defaultPrevented).toBe(true);
    expect(engine.zoom()).toBeGreaterThan(beforeWheel);

    // Resize after manual zoom preserves center model point and selection without refitting.
    const zoomedCenter = engine.viewportToModel({ x: 160, y: 120 });
    const manualZoom = engine.zoom();
    rect = { width: 640, height: 480 };
    resizeCallback!([], {} as ResizeObserver);
    expect(engine.zoom()).toBe(manualZoom);
    expect(engine.selectedElement()).toBe(element.id);
    const resizedCenter = engine.viewportToModel({ x: 320, y: 240 });
    expect(resizedCenter.x).toBeCloseTo(zoomedCenter.x, 4);
    expect(resizedCenter.y).toBeCloseTo(zoomedCenter.y, 4);

    // Two-finger pinch zoom increases scale without mutating layout.
    const dispatchTouch = (type: string, pointerId: number, clientX: number, clientY: number) => {
      const ev = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
      Object.defineProperties(ev, {
        pointerType: { value: 'touch' },
        pointerId: { value: pointerId },
        isPrimary: { value: pointerId === 1 },
        button: { value: 0 },
        clientX: { value: clientX },
        clientY: { value: clientY },
      });
      host.dispatchEvent(ev);
    };
    const beforePinch = engine.zoom();
    dispatchTouch('pointerdown', 1, 200, 240);
    dispatchTouch('pointerdown', 2, 300, 240);
    dispatchTouch('pointermove', 2, 400, 240);
    dispatchTouch('pointerup', 2, 400, 240);
    dispatchTouch('pointerup', 1, 200, 240);
    expect(engine.zoom()).toBeGreaterThan(beforePinch);
    expect(engine.selectedElement()).toBe(element.id);
    expect(engine.exportLayout()).toEqual(layout);

    engine.destroy();
    expect(host.style.touchAction).toBe('');
  });

  it('preserves 1:1 model coordinates and native scroll when camera mode is never activated', () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resizeCallback = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    let rect = { width: 730, height: 320 };
    vi.spyOn(host, 'getBoundingClientRect').mockImplementation(() => ({
      x: 0,
      y: 0,
      width: rect.width,
      height: rect.height,
      top: 0,
      left: 0,
      right: rect.width,
      bottom: rect.height,
      toJSON: () => ({}),
    }));
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 730 });
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: 320 });

    engine.mount(host, { ...layout, size: { width: 500, height: 320 } });
    expect(host.style.touchAction).not.toBe('none');

    // Simulate host settling from parent width (730) to explicit layout width (500) without fitToViewport.
    rect = { width: 500, height: 320 };
    resizeCallback!([], {} as ResizeObserver);

    expect(layer().position()).toEqual({ x: 0, y: 0 });
    expect(engine.zoom()).toBe(1);
    expect(engine.viewportToModel({ x: 395, y: 80 })).toEqual({ x: 395, y: 80 });

    // Wheel events remain unintercepted so scrollable containers keep working.
    const wheel = new WheelEvent('wheel', {
      clientX: 250,
      clientY: 160,
      deltaY: -120,
      cancelable: true,
    });
    host.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(false);
    expect(engine.zoom()).toBe(1);
  });

  it('uses larger transformer anchors on coarse-pointer touch devices', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }));
    engine.mount(host, layout);
    expect(engine['transformer']!.anchorSize()).toBe(18);
  });
});
