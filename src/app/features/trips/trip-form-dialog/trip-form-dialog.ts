import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import {
  TRIP_STATUSES,
  type Trip,
  type TripDraft,
  type TripStatus,
} from '../../../core/models/trip.model';
import { integerValidator, requiredTrimmed } from '../../../shared/forms/validators';
import { TRIP_STATUS_LABELS } from '../../../shared/labels';

export interface TripFormDialogData {
  /** Trip to edit; omit to create a new one. */
  trip?: Trip;
}

export const TRIP_NAME_MAX_LENGTH = 100;

/** Create/edit dialog for a trip's own fields. Closes with a TripDraft, or undefined if cancelled. */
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
  templateUrl: './trip-form-dialog.html',
  styleUrl: '../form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripFormDialog {
  private readonly dialogRef = inject<MatDialogRef<TripFormDialog, TripDraft>>(MatDialogRef);
  private readonly data = inject<TripFormDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly isEdit = !!this.data?.trip;
  protected readonly statuses = TRIP_STATUSES;
  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly nameMaxLength = TRIP_NAME_MAX_LENGTH;

  protected readonly form = this.fb.group({
    name: this.fb.control(this.data?.trip?.name ?? '', [
      requiredTrimmed,
      Validators.maxLength(TRIP_NAME_MAX_LENGTH),
    ]),
    status: this.fb.control<TripStatus>(this.data?.trip?.status ?? 'to-organize'),
    adults: this.fb.control<number | null>(this.data?.trip?.adults ?? 1, [
      Validators.required,
      Validators.min(1),
      integerValidator,
    ]),
    notes: this.fb.control(this.data?.trip?.notes ?? ''),
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, status, adults, notes } = this.form.getRawValue();
    this.dialogRef.close({
      name: name.trim(),
      status,
      adults: adults!,
      notes: notes.trim() || undefined,
    });
  }
}
