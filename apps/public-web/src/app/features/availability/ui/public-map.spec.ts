import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { MAP_ENGINE } from '@mapit/map-engine';
// eslint-disable-next-line no-restricted-imports
import { KonvaMapEngine } from '@mapit/map-engine/adapters/konva/konva-map-engine';
import { publicMapFixture } from '../../../core/public-map.fixture';
import { publicMapLayout } from '../data/public-map-layout';
import { PublicMap } from './public-map';
import { PublicMapExpanded } from './public-map-expanded';

describe('PublicMap engine scope', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PublicMap] });
  });
  afterEach(() => TestBed.resetTestingModule());

  it('gives every map its own engine without destroying the sibling', () => {
    const first = TestBed.createComponent(PublicMap);
    const second = TestBed.createComponent(PublicMap);
    const firstEngine = first.debugElement.injector.get(MAP_ENGINE);
    const secondEngine = second.debugElement.injector.get(MAP_ENGINE);

    expect(firstEngine).toBeInstanceOf(KonvaMapEngine);
    expect(secondEngine).toBeInstanceOf(KonvaMapEngine);
    expect(secondEngine).not.toBe(firstEngine);

    const destroy = vi.spyOn(firstEngine, 'destroy');
    const siblingDestroy = vi.spyOn(secondEngine, 'destroy');
    first.destroy();
    expect(destroy).toHaveBeenCalledOnce();
    expect(siblingDestroy).not.toHaveBeenCalled();
  });
});

describe('PublicMap lifecycle and selection', () => {
  let click: (payload: { id: string | null }) => void;
  const port = {
    mount: vi.fn(),
    load: vi.fn(),
    destroy: vi.fn(),
    setEditable: vi.fn(),
    setGridVisible: vi.fn(),
    setOperationalDisplay: vi.fn(),
    fitToViewport: vi.fn(),
    zoomBy: vi.fn(),
    setPanning: vi.fn(),
    setSelectedElement: vi.fn(),
    selectedElement: signal<string | null>(null),
    onElementClick: vi.fn((cb: (payload: { id: string | null }) => void) => {
      click = cb;
    }),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.open = true;
      };
      HTMLDialogElement.prototype.close = function close() {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      };
    }
    TestBed.configureTestingModule({ imports: [PublicMap, PublicMapExpanded] });
    TestBed.overrideComponent(PublicMap, {
      set: { providers: [{ provide: MAP_ENGINE, useValue: port }] },
    });
  });
  afterEach(() => TestBed.resetTestingModule());

  it('mounts readonly, syncs keyboard/list ID, loads without remount and destroys once', async () => {
    const fixture = TestBed.createComponent(PublicMap);
    const map = publicMapFixture();
    fixture.componentRef.setInput(
      'layout',
      publicMapLayout(map.floors[0]!, map.floors[0]!.sectors[0]!),
    );
    fixture.componentRef.setInput('selectedId', 'space-a');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(port.setEditable.mock.invocationCallOrder[0]).toBeLessThan(
      port.mount.mock.invocationCallOrder[0]!,
    );
    expect(port.setGridVisible).toHaveBeenCalledWith(false);
    expect(port.setOperationalDisplay).toHaveBeenCalledWith(true);
    expect(port.fitToViewport).toHaveBeenCalledOnce();
    expect(port.setSelectedElement).toHaveBeenLastCalledWith('space-a');
    fixture.componentRef.setInput('selectedId', 'space-b');
    fixture.detectChanges();
    expect(port.setSelectedElement).toHaveBeenLastCalledWith('space-b');
    expect(port.load).not.toHaveBeenCalled();
    fixture.componentRef.setInput(
      'layout',
      publicMapLayout(map.floors[0]!, map.floors[0]!.sectors[1]!),
    );
    fixture.detectChanges();
    expect(port.mount).toHaveBeenCalledOnce();
    expect(port.load).toHaveBeenCalledOnce();
    fixture.destroy();
    expect(port.destroy).toHaveBeenCalledOnce();
  });

  it('emits the same eligible ID on click and reverts blocked IDs without changing availability', () => {
    const fixture = TestBed.createComponent(PublicMap);
    const map = publicMapFixture();
    fixture.componentRef.setInput(
      'layout',
      publicMapLayout(map.floors[0]!, map.floors[0]!.sectors[0]!),
    );
    fixture.detectChanges();
    const selected = vi.fn();
    fixture.componentInstance.selected.subscribe(selected);
    click({ id: 'space-a' });
    expect(selected).toHaveBeenCalledWith('space-a');
    click({ id: 'reserved' });
    click({ id: 'unavailable' });
    expect(selected).toHaveBeenCalledTimes(1);
    expect(port.setSelectedElement).toHaveBeenLastCalledWith(null);
  });

  it('exposes the camera controls without changing the selection', () => {
    const fixture = TestBed.createComponent(PublicMap);
    const map = publicMapFixture();
    fixture.componentRef.setInput(
      'layout',
      publicMapLayout(map.floors[0]!, map.floors[0]!.sectors[0]!),
    );
    fixture.detectChanges();
    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.map-tools button',
      ),
    );
    buttons[0]!.click();
    expect(port.zoomBy).toHaveBeenCalledWith(1.2);
    buttons[2]!.click();
    expect(port.fitToViewport).toHaveBeenCalledTimes(2);
    buttons[3]!.click();
    fixture.detectChanges();
    expect(port.setPanning).toHaveBeenLastCalledWith(true);
  });

  it('opens as a modal, shares the selection and closes without clearing it', () => {
    const fixture = TestBed.createComponent(PublicMapExpanded);
    const map = publicMapFixture();
    fixture.componentRef.setInput(
      'layout',
      publicMapLayout(map.floors[0]!, map.floors[0]!.sectors[0]!),
    );
    fixture.componentRef.setInput('selectedId', 'space-a');
    const selected = vi.fn();
    const closed = vi.fn();
    fixture.componentInstance.selected.subscribe(selected);
    fixture.componentInstance.closed.subscribe(closed);
    fixture.detectChanges();

    fixture.componentInstance.open();
    const dialog = fixture.debugElement.query(By.css('dialog')).nativeElement as HTMLDialogElement;
    expect(dialog.open).toBe(true);

    const expandedMap = fixture.debugElement.query(By.directive(PublicMap))
      .componentInstance as PublicMap;
    expandedMap.selected.emit('space-a');
    expect(selected).toHaveBeenCalledWith('space-a');

    fixture.componentInstance.close();
    expect(dialog.open).toBe(false);
    expect(closed).toHaveBeenCalledOnce();
  });
});
