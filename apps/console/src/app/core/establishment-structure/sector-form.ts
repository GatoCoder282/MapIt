import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { Sector } from '@mapit/api-client';
import { localizeString, STRINGS } from '../strings';
import { SpacesStore } from './spaces-store';

/** Formulario inline de creación de sector (CU-05 · MAP-70). */
@Component({
  selector: 'mapit-sector-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- La animación de entrada la hace el keyframe CSS formSlideIn del :host.
         Sin at-formEnter: Angular lo trataba como trigger sin declarar (NG05105). -->
    <div class="sector-form">
      <div class="form-header">
        <p class="form-eyebrow">
          {{
            store.isEditingSector()
              ? store.strings_.sectors.form.eyebrowEdit
              : store.strings_.sectors.form.eyebrowNew
          }}
        </p>
        <h4 class="form-title">
          {{
            store.isEditingSector()
              ? store.strings_.sectors.form.editTitle
              : store.strings_.sectors.form.createTitle
          }}
        </h4>
      </div>

      @if (store.error(); as error) {
        <p class="message error" role="alert">{{ localizeString(error) }}</p>
      }

      <form (submit)="save($event)">
        @if (floorName(); as name) {
          <p class="field-hint">{{ strings.editor.monitor.floor }} · {{ name }}</p>
        }
        <label class="name-field">
          <span class="field-label">{{ store.strings_.sectors.form.nameLabel }}</span>
          <div class="input-wrapper">
            <input
              #nameInput
              type="text"
              [value]="store.sectorDraft().name"
              [attr.maxlength]="store.strings_.sectors.form.nameMaxLength"
              [placeholder]="store.strings_.sectors.form.namePlaceholder"
              (input)="store.setSectorName(nameInput.value)"
              [disabled]="store.saving()"
              autocomplete="off"
            />
            <span class="char-count"
              >{{ store.sectorDraft().name.length }}/{{
                store.strings_.sectors.form.nameMaxLength
              }}</span
            >
          </div>
          <p class="field-hint">{{ store.strings_.sectors.form.slugHint }}</p>
        </label>
        <label class="name-field">
          <span class="field-label">{{ strings.editor.capacity }}</span>
          <input
            #capacity
            type="number"
            min="1"
            max="2147483647"
            [disabled]="store.saving()"
            [value]="store.sectorDraft().capacity ?? ''"
            (input)="store.setSectorCapacity(capacity.valueAsNumber)"
          />
        </label>

        <div class="form-actions">
          <button
            class="btn-secondary"
            type="button"
            [disabled]="store.saving()"
            (click)="onCancel()"
          >
            {{ store.strings_.sectors.form.cancelButton }}
          </button>
          <button
            class="btn-primary"
            type="submit"
            [disabled]="store.saving() || !store.sectorDraft().name.trim()"
          >
            {{
              store.saving()
                ? store.strings_.sectors.form.saving
                : store.isEditingSector()
                  ? store.strings_.sectors.form.updateButton
                  : store.strings_.sectors.form.saveButton
            }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: `
    :host {
      display: block;
      animation: formSlideIn 0.15s var(--mapit-ease-out);
    }

    @keyframes formSlideIn {
      from {
        opacity: 0;
        transform: translateY(-8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .sector-form {
      margin-top: 0.5rem;
      padding: 1rem;
      background: var(--mapit-color-surface);
      border: 1px solid var(--mapit-color-border);
      border-radius: var(--mapit-radius);
    }

    .form-header {
      margin-bottom: 1rem;
    }

    .form-eyebrow {
      margin: 0 0 0.25rem;
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--mapit-color-primary);
    }

    .form-title {
      margin: 0;
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--mapit-color-text);
    }

    .message {
      margin: 0 0 0.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: var(--mapit-radius-input);
      font-size: 0.8125rem;
    }

    .error {
      color: var(--mapit-color-error);
      background: #fef2f2;
    }

    .name-field {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .field-label {
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--mapit-color-text);
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    input[type='text'],
    input[type='number'] {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      min-height: 2.75rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--mapit-color-border-input);
      border-radius: var(--mapit-radius-input);
      color: var(--mapit-color-text);
      font: inherit;
      font-size: 0.875rem;
      background: var(--mapit-color-surface);
      transition:
        border-color 0.15s ease,
        box-shadow 0.15s ease;
    }

    input[type='text'] {
      padding-right: 60px; /* Space for char count */
    }

    input[type='text']:focus,
    input[type='number']:focus {
      outline: none;
      border-color: var(--mapit-color-primary);
      box-shadow: 0 0 0 3px var(--mapit-color-focus-ring);
    }

    input:disabled {
      background: var(--mapit-color-surface-low);
      color: var(--mapit-color-text-muted);
      cursor: not-allowed;
    }

    .char-count {
      position: absolute;
      right: 0.5rem;
      font-size: 0.6875rem;
      color: var(--mapit-color-text-muted);
      pointer-events: none;
    }

    .field-hint {
      margin: 0;
      font-size: 0.6875rem;
      color: var(--mapit-color-text-muted);
    }

    .form-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--mapit-color-border);
    }

    .btn-secondary,
    .btn-primary {
      display: inline-flex;
      flex: 1 1 auto;
      align-items: center;
      justify-content: center;
      min-height: 2.75rem;
      padding: 0.5rem 1rem;
      border-radius: var(--mapit-radius-input);
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-secondary {
      border: 1px solid var(--mapit-color-border);
      background: var(--mapit-color-surface);
      color: var(--mapit-color-text);
    }

    .btn-secondary:hover:not(:disabled) {
      background: var(--mapit-color-surface-low);
      border-color: var(--mapit-color-text-muted);
    }

    .btn-primary {
      border: none;
      background: var(--mapit-color-primary);
      color: var(--mapit-color-on-primary);
    }

    .btn-primary:hover:not(:disabled) {
      background: #1628b8;
    }

    .btn-primary:disabled,
    .btn-secondary:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `,
})
export class SectorFormComponent {
  protected readonly localizeString = localizeString;
  readonly floorId = input.required<string>();
  readonly saved = output<Sector>();
  readonly formClosed = output<void>();

  protected readonly store = inject(SpacesStore);
  protected readonly strings = STRINGS.spaces;
  protected readonly floorName = computed(
    () => this.store.floors().find((floor) => floor.id === this.floorId())?.name,
  );
  private readonly baseline = signal<string | null>(null);
  private editing = false;
  readonly dirty = computed(() => {
    const name = this.store.sectorDraft().name;
    return this.store.isEditingSector()
      ? this.baseline() !== null && name !== this.baseline()
      : !!name.trim();
  });

  constructor() {
    effect(() => {
      const isEditing = this.store.isEditingSector();
      if (isEditing && !this.editing) this.baseline.set(this.store.sectorDraft().name);
      if (!isEditing) this.baseline.set(null);
      this.editing = isEditing;
    });
  }

  protected save(event: Event): void {
    event.preventDefault();
    const name = this.store.sectorDraft().name.trim();
    if (!name) return;

    this.store.saveSector(this.floorId(), name, this.store.sectorDraft().capacity).subscribe({
      next: (sector) => this.saved.emit(sector),
      error: () => {}, // Error handled in store
    });
  }

  protected onCancel(): void {
    this.formClosed.emit();
  }
}
