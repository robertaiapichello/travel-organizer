import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { map } from 'rxjs';
import { roundToCents } from '../../../core/models/trip-rules';
import {
  BAGGAGE_OPTIONS,
  type BaggageOption,
  type TripEntry,
  type TripEntryDraft,
} from '../../../core/models/trip.model';
import { fromIsoDate, toIsoDate } from '../../../core/utils/iso-date';
import {
  CrossFieldErrorStateMatcher,
  TouchedOrDirtyErrorStateMatcher,
} from '../../../shared/forms/error-state';
import {
  dateRangeValidator,
  httpUrlValidator,
  requiredTrimmed,
} from '../../../shared/forms/validators';
import { BAGGAGE_LABELS, DESTINATION_LABELS } from '../../../shared/labels';

export interface EntryFormDialogData {
  /** Entry to edit; omit to create a new one. */
  entry?: TripEntry;
  /**
   * Persists the draft. The dialog stays open, with Save disabled, until it settles:
   * it closes with the resolved entry, or stays open (keeping the input) if it rejects.
   */
  save: (draft: TripEntryDraft) => Promise<TripEntry>;
}

const PLACE_MAX_LENGTH = 100;

/**
 * Create/edit dialog for a trip entry (a "destinazione" in the UI).
 * Closes with the saved TripEntry, or undefined if cancelled.
 */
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
  providers: [{ provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher }],
  templateUrl: './entry-form-dialog.html',
  styleUrl: '../form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryFormDialog {
  private readonly dialogRef = inject<MatDialogRef<EntryFormDialog, TripEntry>>(MatDialogRef);
  private readonly data = inject<EntryFormDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly isEdit = !!this.data.entry;
  protected readonly baggageOptions = BAGGAGE_OPTIONS;
  protected readonly baggageLabels = BAGGAGE_LABELS;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly placeMaxLength = PLACE_MAX_LENGTH;
  /** "Return before departure" is shown on the return date, also after editing the departure. */
  protected readonly returnDateErrorMatcher = new CrossFieldErrorStateMatcher('dateRange', [
    'departureDate',
  ]);

  protected readonly form = this.createForm(this.data.entry);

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
    const value = this.form.getRawValue();
    const draft: TripEntryDraft = {
      origin: value.origin.trim(),
      destination: value.destination.trim(),
      departureDate: toIsoDate(value.departureDate!),
      returnDate: value.returnDate ? toIsoDate(value.returnDate) : undefined,
      totalPrice: roundToCents(value.totalPrice!),
      direct: value.direct,
      baggage: value.baggage,
      notes: value.notes.trim() || undefined,
      link: value.link.trim() || undefined,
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

  private createForm(entry: TripEntry | undefined) {
    // Validators.required makes Material show the asterisk; requiredTrimmed also rejects blanks.
    const place = [Validators.required, requiredTrimmed, Validators.maxLength(PLACE_MAX_LENGTH)];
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
