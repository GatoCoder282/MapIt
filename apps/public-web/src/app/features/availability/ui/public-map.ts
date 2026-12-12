import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { LucideHand, LucideMaximize, LucideMinus, LucidePlus } from '@lucide/angular';
import { MAP_ENGINE, type MapLayout } from '@mapit/map-engine';
// eslint-disable-next-line no-restricted-imports
import { provideKonvaMapEngine } from '@mapit/map-engine/adapters/konva/konva-map-engine';
import { STRINGS } from '../../../core/strings';

let nextPublicMapId = 0;

@Component({
  selector: 'mp-public-map',
  providers: [provideKonvaMapEngine()],
  imports: [LucideHand, LucideMaximize, LucideMinus, LucidePlus],
  templateUrl: './public-map.html',
  styleUrl: './public-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicMap {
  readonly layout = input.required<MapLayout>();
  readonly selectedId = input<string | null>(null);
  readonly selected = output<string | null>();
  private readonly port = inject(MAP_ENGINE);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly scroll = viewChild.required<ElementRef<HTMLElement>>('scroll');
  private mounted = false;
  private currentLayout: MapLayout | null = null;
  protected readonly panning = signal(false);
  protected readonly strings = STRINGS.availability;
  protected readonly helpId = `public-map-help-${++nextPublicMapId}`;

  focus(): void {
    this.scroll().nativeElement.focus();
  }

  protected zoom(factor: number): void {
    this.port.zoomBy?.(factor);
  }

  protected fit(): void {
    this.port.fitToViewport?.();
  }

  protected togglePan(): void {
    this.panning.update((value) => !value);
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => this.port.destroy());
    effect(() => this.port.setPanning?.(this.panning()));
    effect(() => {
      const layout = this.layout();
      const host = this.host().nativeElement;
      const selected = this.selectedId();
      untracked(() => {
        this.port.setEditable(false);
        if (!this.mounted) {
          this.port.mount(host, layout);
          this.port.onElementClick(({ id }) => {
            const element = this.layout().elements.find((item) => item.id === id);
            if (id === null || (element?.reservable && element.availability === 'AVAILABLE'))
              this.selected.emit(id);
            else this.port.setSelectedElement(this.selectedId());
          });
          this.port.setGridVisible?.(false);
          this.port.setOperationalDisplay?.(true);
          this.port.fitToViewport?.();
          this.mounted = true;
        } else if (this.currentLayout !== layout) this.port.load(layout);
        this.currentLayout = layout;
        this.port.setSelectedElement(selected);
      });
    });
  }
}
