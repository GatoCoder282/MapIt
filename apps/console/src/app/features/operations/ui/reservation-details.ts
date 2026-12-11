import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  Injector,
  output,
  viewChild,
} from '@angular/core';
import { I18nService, LocalizedDatePipe, LocalizedNumberPipe } from '@mapit/i18n';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import {
  LucideArrowLeft,
  LucideCalendarCheck,
  LucideCheck,
  LucideClock3,
  LucideLoaderCircle,
  LucidePencil,
  LucideUserRound,
  LucideUsers,
  LucideX,
} from '@lucide/angular';
import { STRINGS } from '../../../core/strings';
import { ReservationDetailsStore } from '../model/reservation-details-store';

@Component({
  selector: 'mapit-reservation-details',
  imports: [
    LocalizedDatePipe,
    LocalizedNumberPipe,
    RouterLink,
    NgTemplateOutlet,
    LucideArrowLeft,
    LucideCalendarCheck,
    LucideCheck,
    LucideClock3,
    LucideLoaderCircle,
    LucidePencil,
    LucideUserRound,
    LucideUsers,
    LucideX,
  ],
  templateUrl: './reservation-details.html',
  styleUrl: './reservation-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { tabindex: '-1', '[attr.aria-busy]': 'store.busy() || store.loading()' },
})
export class ReservationDetails {
  readonly closed = output<void>();
  protected readonly store = inject(ReservationDetailsStore);
  protected readonly strings = STRINGS.spaces.editor.monitor.reservationDetails;
  protected readonly monitor = STRINGS.spaces.editor.monitor;
  protected readonly fields = STRINGS.spaces.editor.monitor.quickBooking;
  protected readonly form = STRINGS.reservations.form;
  protected readonly states = STRINGS.checkIn.reservationStates;
  protected readonly capacityLabel = STRINGS.spaces.editor.capacity;
  protected readonly locale = inject(I18nService).locale;
  private readonly injector = inject(Injector);
  private readonly date = viewChild<ElementRef<HTMLInputElement>>('date');
  private readonly confirmation = viewChild<ElementRef<HTMLDialogElement>>('confirmation');

  protected edit(): void {
    this.store.edit();
    afterNextRender(() => this.date()?.nativeElement.focus(), { injector: this.injector });
  }

  protected cancel(): void {
    if (!this.store.busy()) this.confirmation()?.nativeElement.showModal();
  }

  protected confirmCancellation(): void {
    this.confirmation()?.nativeElement.close();
    this.store.act('CANCEL');
  }
}
