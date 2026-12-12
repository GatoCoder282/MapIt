import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArmchair,
  LucideCalendarDays,
  LucideCheckCircle2,
  LucideClock3,
  LucideInfo,
  LucideLayers,
  LucideMap,
  LucideMapPin,
  LucideMaximize,
  LucideUsers,
  LucideArrowRight,
} from '@lucide/angular';
import { localizeSpaceName, STRINGS } from '../../../core/strings';
import { AvailabilityStore } from '../model/availability-store';
import { PublicMap } from './public-map';
import { PublicMapExpanded } from './public-map-expanded';

@Component({
  selector: 'mp-space-selection',
  imports: [
    RouterLink,
    PublicMap,
    PublicMapExpanded,
    LucideArmchair,
    LucideCalendarDays,
    LucideCheckCircle2,
    LucideClock3,
    LucideInfo,
    LucideLayers,
    LucideMap,
    LucideMapPin,
    LucideMaximize,
    LucideUsers,
    LucideArrowRight,
  ],
  templateUrl: './space-selection.html',
  styleUrl: './space-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpaceSelection {
  readonly tenantSlug = input.required<string>();
  readonly establishmentSlug = input.required<string>();
  readonly dateLabel = input.required<string>();
  readonly selected = output<string | null>();
  protected readonly store = inject(AvailabilityStore);
  protected readonly spaceName = localizeSpaceName;
  protected readonly strings = STRINGS;
  protected readonly states = ['AVAILABLE', 'RESERVED', 'UNAVAILABLE'] as const;
  protected readonly typeLabels: Readonly<Record<string, string>> = STRINGS.availability.types;
  private readonly expandedMap = viewChild.required(PublicMapExpanded);
  private readonly inlineMap = viewChild.required(PublicMap);

  protected expand(): void {
    this.expandedMap().open();
  }

  protected restoreMapFocus(): void {
    this.inlineMap().focus();
  }

  protected value(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}
