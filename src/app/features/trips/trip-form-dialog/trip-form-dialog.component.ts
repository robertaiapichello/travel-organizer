import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { map } from 'rxjs';
import {
  TRIP_STATUSES,
  type Trip,
  type TripDraft,
  type TripStatus,
} from '../../../core/models/trip.model';
import { TouchedOrDirtyErrorStateMatcher } from '../../../shared/forms/error-state.util';
import { integerValidator, requiredTrimmed } from '../../../shared/forms/form.validators';
import {
  COMMON_LABELS,
  TRIP_FORM_LABELS,
  TRIP_LABELS,
  TRIP_STATUS_LABELS,
} from '../../../shared/labels.constants';

export interface TripFormDialogData {
  /** Trip to edit; omit to create a new one. */
  trip?: Trip;
  /**
   * Persists the draft. The dialog stays open, with Save disabled, until it settles:
   * it closes with the resolved trip, or stays open (keeping the input) if it rejects.
   */
  save: (draft: TripDraft) => Promise<Trip>;
}

export const TRIP_NAME_MAX_LENGTH = 100;

/** Create/edit dialog for a trip's own fields. Closes with the saved Trip, or undefined if cancelled. */
@Component({
  selector: 'app-trip-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  providers: [{ provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher }],
  templateUrl: './trip-form-dialog.component.html',
  styleUrl: '../_form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripFormDialogComponent {
  private readonly dialogRef = inject<MatDialogRef<TripFormDialogComponent, Trip>>(MatDialogRef);
  private readonly data = inject<TripFormDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly isEdit = !!this.data.trip;
  protected readonly statuses = TRIP_STATUSES;
  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly labels = TRIP_FORM_LABELS;
  protected readonly tripLabels = TRIP_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly nameMaxLength = TRIP_NAME_MAX_LENGTH;

  protected readonly form = this.fb.group({
    name: this.fb.control(this.data.trip?.name ?? '', [
      // Validators.required makes Material show the asterisk; requiredTrimmed also rejects blanks.
      Validators.required,
      requiredTrimmed,
      Validators.maxLength(TRIP_NAME_MAX_LENGTH),
    ]),
    status: this.fb.control<TripStatus>(this.data.trip?.status ?? 'to-organize'),
    adults: this.fb.control<number | null>(this.data.trip?.adults ?? 1, [
      Validators.required,
      Validators.min(1),
      integerValidator,
    ]),
    notes: this.fb.control(this.data.trip?.notes ?? ''),
  });

  protected readonly saving = signal(false);
  private readonly invalid = toSignal(this.form.statusChanges.pipe(map(() => this.form.invalid)), {
    initialValue: this.form.invalid,
  });
  protected readonly saveDisabled = computed(() => this.invalid() || this.saving());

  protected async submit(): Promise<void> {
    // Guards implicit submission (Enter) too: it must never save an invalid form.
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, status, adults, notes } = this.form.getRawValue();
    const draft: TripDraft = {
      name: name.trim(),
      status,
      adults: adults!,
      notes: notes.trim() || undefined,
    };

    this.saving.set(true);
    this.dialogRef.disableClose = true;
    try {
      this.dialogRef.close(await this.data.save(draft));
    } catch {
      // The caller reports the failure; keep the dialog open so the input is not lost.
      this.saving.set(false);
      this.dialogRef.disableClose = false;
    }
  }
}
