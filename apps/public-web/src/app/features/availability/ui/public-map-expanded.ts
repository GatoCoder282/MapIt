import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { LucideMaximize, LucideX } from '@lucide/angular';
import type { MapLayout } from '@mapit/map-engine';
import { STRINGS } from '../../../core/strings';
import { PublicMap } from './public-map';

@Component({
  selector: 'mp-public-map-expanded',
  imports: [PublicMap, LucideMaximize, LucideX],
  templateUrl: './public-map-expanded.html',
  styleUrl: './public-map-expanded.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicMapExpanded {
  readonly layout = input.required<MapLayout>();
  readonly selectedId = input<string | null>(null);
  readonly selected = output<string | null>();
  readonly closed = output<void>();
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly map = viewChild.required(PublicMap);
  protected readonly strings = STRINGS.availability;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  open(): void {
    const element = this.dialog().nativeElement;
    if (!element.open) {
      element.showModal();
      void Promise.resolve().then(() => this.map().focus());
    }
  }

  close(): void {
    const element = this.dialog().nativeElement;
    if (element.open) element.close();
  }

  protected onClose(): void {
    this.closed.emit();
  }
}
