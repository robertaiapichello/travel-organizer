import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  type AbstractControl,
  type FormGroupDirective,
  type NgForm,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { roundToCents } from '../../../core/models/trip-rules';
import {
  BAGGAGE_OPTIONS,
  type BaggageOption,
  type TripEntry,
  type TripEntryDraft,
} from '../../../core/models/trip.model';
import { fromIsoDate, toIsoDate } from '../../../core/utils/iso-date';
import {
  dateRangeValidator,
  httpUrlValidator,
  requiredTrimmed,
} from '../../../shared/forms/validators';
import { BAGGAGE_LABELS, DESTINATION_LABELS } from '../../../shared/labels';

export interface EntryFormDialogData {
  /** Entry to edit; omit to create a new one. */
  entry?: TripEntry;
}

const PLACE_MAX_LENGTH = 100;

/** Shows the return date as invalid also when the group's date range check fails. */
class ReturnDateErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    const invalid = !!control && (control.invalid || !!control.parent?.hasError('dateRange'));
    return invalid && (!!control?.touched || !!form?.submitted);
  }
}

/** Create/edit dialog for a trip entry. Closes with a TripEntryDraft, or undefined if cancelled. */
@Component({
  selector: 'app-entry-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatDatepickerModule,
  ],
  templateUrl: './entry-form-dialog.html',
  styleUrl: '../form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryFormDialog {
  private readonly dialogRef = inject<MatDialogRef<EntryFormDialog, TripEntryDraft>>(MatDialogRef);
  private readonly data = inject<EntryFormDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly isEdit = !!this.data?.entry;
  protected readonly baggageOptions = BAGGAGE_OPTIONS;
  protected readonly baggageLabels = BAGGAGE_LABELS;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly placeMaxLength = PLACE_MAX_LENGTH;
  protected readonly returnDateErrorMatcher = new ReturnDateErrorStateMatcher();

  protected readonly form = this.createForm(this.data?.entry);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.dialogRef.close({
      origin: value.origin.trim(),
      destination: value.destination.trim(),
      departureDate: toIsoDate(value.departureDate!),
      returnDate: value.returnDate ? toIsoDate(value.returnDate) : undefined,
      totalPrice: roundToCents(value.totalPrice!),
      direct: value.direct,
      baggage: value.baggage,
      notes: value.notes.trim() || undefined,
      link: value.link.trim() || undefined,
    });
  }

  private createForm(entry: TripEntry | undefined) {
    const place = [requiredTrimmed, Validators.maxLength(PLACE_MAX_LENGTH)];
    return this.fb.group(
      {
        origin: this.fb.control(entry?.origin ?? '', place),
        destination: this.fb.control(entry?.destination ?? '', place),
        departureDate: this.fb.control<Date | null>(fromIsoDate(entry?.departureDate), [
          Validators.required,
        ]),
        returnDate: this.fb.control<Date | null>(fromIsoDate(entry?.returnDate)),
        totalPrice: this.fb.control<number | null>(entry?.totalPrice ?? null, [
          Validators.required,
          Validators.min(0),
        ]),
        direct: this.fb.control(entry?.direct ?? true),
        baggage: this.fb.control<BaggageOption>(entry?.baggage ?? 'carry-on'),
        notes: this.fb.control(entry?.notes ?? ''),
        link: this.fb.control(entry?.link ?? '', [httpUrlValidator]),
      },
      { validators: [dateRangeValidator('departureDate', 'returnDate')] },
    );
  }
}
