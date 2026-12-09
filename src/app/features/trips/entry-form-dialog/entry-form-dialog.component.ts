import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  DEFAULT_PRICE_ENTRY_MODE,
  equivalentPrice,
  formatDuration,
  initialPriceEntry,
  PRICE_ENTRY_MODE_KEY,
  PRICE_MODES,
  type PriceEntry,
  type PriceMode,
  priceModeChanged,
  priceTyped,
  shownPrice,
} from '../../../core/models/trip-rules.util';
import { storedChoice } from '../../../core/utils/stored-choice.util';
import {
  BAGGAGE_OPTIONS,
  type TripEntry,
  type TripEntryDraft,
} from '../../../core/models/trip.model';
import { AirportFieldComponent } from '../../../shared/airport-field/airport-field.component';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import {
  CrossFieldErrorStateMatcher,
  TouchedErrorStateMatcher,
  TouchedOrDirtyErrorStateMatcher,
} from '../../../shared/forms/error-state.util';
import {
  AIRPORT_FIELD_LABELS,
  arrivalOffsetLabel,
  BAGGAGE_LABELS,
  COMMON_LABELS,
  dayOffsetLabel,
  DESTINATION_LABELS,
  ENTRY_FORM_LABELS,
  equivalentPriceLabel,
  FLIGHT_LABELS,
  PRICE_MODE_LABELS,
  removeStopoverLabel,
} from '../../../shared/labels.constants';
import {
  createEntryForm,
  createStopoverForm,
  type LegForm,
  type LegKey,
  legHasData,
  legInfo,
  stopoversHaveData,
  toEntryDraft,
} from './entry-form.util';

export interface EntryFormDialogData {
  /** Entry to edit; omit to create a new one. */
  entry?: TripEntry;
  /** Adults of the trip: a price typed per adult is multiplied by them. */
  adults: number;
  /**
   * Persists the draft. The dialog stays open, with Save disabled, until it settles:
   * it closes with the resolved entry, or stays open (keeping the input) if it rejects.
   */
  save: (draft: TripEntryDraft) => Promise<TripEntry>;
}

const LEG_KEYS: readonly LegKey[] = ['outbound', 'inbound'];

/**
 * Create/edit dialog for a trip entry (a "destinazione" in the UI), with an "Andata"
 * section and, when a return date is set, a "Ritorno" section.
 * Closes with the saved TripEntry, or undefined if cancelled.
 */
@Component({
  selector: 'app-entry-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    CurrencyPipe,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatDatepickerModule,
    AirportFieldComponent,
  ],
  providers: [{ provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher }],
  templateUrl: './entry-form-dialog.component.html',
  styleUrls: ['../_form-dialog.scss', './entry-form-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryFormDialogComponent {
  private readonly dialogRef =
    inject<MatDialogRef<EntryFormDialogComponent, TripEntry>>(MatDialogRef);
  private readonly data = inject<EntryFormDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);

  protected readonly isEdit = !!this.data.entry;
  protected readonly baggageOptions = BAGGAGE_OPTIONS;
  protected readonly baggageLabels = BAGGAGE_LABELS;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly flightLabels = FLIGHT_LABELS;
  protected readonly airportLabels = AIRPORT_FIELD_LABELS;
  protected readonly labels = ENTRY_FORM_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly arrivalOffsetLabel = arrivalOffsetLabel;
  protected readonly formatDuration = formatDuration;
  protected readonly dayOffsetLabel = dayOffsetLabel;
  protected readonly removeStopoverLabel = removeStopoverLabel;
  protected readonly priceModeLabels = PRICE_MODE_LABELS;
  protected readonly equivalentPriceLabel = equivalentPriceLabel;

  protected readonly form = createEntryForm(this.fb, this.data.entry);

  /** Adults of the trip; the "Totale / Per adulto" toggle is hidden for a single adult. */
  protected readonly adults = this.data.adults;
  protected readonly showPriceMode = this.adults > 1;

  /** Last price entry mode chosen on this device (per-device preference). */
  private readonly storedPriceMode = storedChoice<PriceMode>(
    PRICE_ENTRY_MODE_KEY,
    PRICE_MODES,
    DEFAULT_PRICE_ENTRY_MODE,
  );

  /**
   * The price field: its mode and the total that will be saved. The total only changes
   * when the user types a price, so an untouched price is saved exactly as stored.
   */
  protected readonly price = signal<PriceEntry>(
    initialPriceEntry(
      this.data.entry?.totalPrice,
      this.showPriceMode ? this.storedPriceMode() : 'total',
    ),
  );

  /** "= 99,99 € totale" / "= 33,33 € a persona" under the field, or null. */
  protected readonly equivalent = computed(() =>
    this.showPriceMode ? equivalentPrice(this.price(), this.adults) : null,
  );

  /** Cross-field errors, each shown on the field the user has to fix. */
  protected readonly matchers = {
    default: new TouchedOrDirtyErrorStateMatcher(),
    /** A URL is invalid while being typed: its error waits until the field loses focus. */
    link: new TouchedErrorStateMatcher(),
    returnDate: new CrossFieldErrorStateMatcher('dateRange', ['departureDate']),
    destination: new CrossFieldErrorStateMatcher('sameAirport', ['origin']),
    outboundArrival: new CrossFieldErrorStateMatcher('outboundTooLong', ['outbound.departureTime']),
    inboundArrival: new CrossFieldErrorStateMatcher('inboundTooLong', ['inbound.departureTime']),
    inboundDeparture: new CrossFieldErrorStateMatcher('inboundBeforeOutbound', [
      'departureDate',
      'returnDate',
      'outbound.arrivalTime',
    ]),
  };

  /** Bumped on every form event, so the computed values below follow the form. */
  private readonly formVersion = signal(0);

  /** The legs to show: always "Andata", "Ritorno" only while there is a return date. */
  protected readonly legs = computed(() => {
    this.formVersion();
    return LEG_KEYS.filter((key) => this.form.controls[key].enabled).map((key) => ({
      key,
      title: FLIGHT_LABELS[key],
      form: this.form.controls[key],
      info: legInfo(this.form, key),
    }));
  });

  protected readonly saving = signal(false);
  private readonly invalid = computed(() => {
    this.formVersion();
    return this.form.invalid;
  });
  protected readonly saveDisabled = computed(() => this.invalid() || this.saving());

  /** Last valid return date, restored if the user keeps the inbound leg. */
  private lastReturnDate = this.form.controls.returnDate.value;

  constructor() {
    this.showPrice();
    // User input only: the field is written with emitEvent: false (see showPrice).
    this.form.controls.totalPrice.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((entered) =>
        this.price.update((state) => priceTyped(state, entered, this.adults)),
      );

    this.form.events
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formVersion.update((v) => v + 1));

    // A return date adds the "Ritorno" section (clearing it is handled on dateChange).
    this.form.controls.returnDate.valueChanges.pipe(takeUntilDestroyed()).subscribe((date) => {
      if (date) {
        this.lastReturnDate = date;
        this.form.controls.inbound.enable();
      }
    });

    // "Diretto" on clears the stopovers of that leg, after confirmation if they hold data.
    for (const key of LEG_KEYS) {
      const leg = this.form.controls[key];
      leg.controls.direct.valueChanges.pipe(takeUntilDestroyed()).subscribe((direct) => {
        if (direct) {
          void this.onDirectTurnedOn(leg);
        }
      });
    }
  }

  /**
   * The toggle has already switched to "Diretto" when this runs. Stopovers with data are
   * only cleared once confirmed; on cancel (button, Esc, backdrop) the toggle goes back
   * to off and the stopover controls are left untouched.
   */
  private async onDirectTurnedOn(leg: LegForm): Promise<void> {
    if (stopoversHaveData(leg)) {
      const confirmed = await confirm(this.dialog, {
        title: FLIGHT_LABELS.switchToDirectTitle,
        message: FLIGHT_LABELS.switchToDirectMessage,
        confirmLabel: FLIGHT_LABELS.switchToDirectConfirm,
      });
      if (!confirmed) {
        leg.controls.direct.setValue(false);
        return;
      }
    }
    leg.controls.stopovers.clear();
  }

  /** "Totale / Per adulto": shows the same total in the other mode, without changing it. */
  protected setPriceMode(mode: PriceMode): void {
    this.storedPriceMode.set(mode);
    this.price.update((state) => priceModeChanged(state, mode));
    this.showPrice();
  }

  /** Writes the state's value into the field, in its mode, without touching the total. */
  private showPrice(): void {
    const control = this.form.controls.totalPrice;
    const shown = shownPrice(this.price(), this.adults);
    if (shown !== control.value) {
      control.setValue(shown, { emitEvent: false });
    }
  }

  protected title(): string {
    return this.isEdit ? DESTINATION_LABELS.editTitle : DESTINATION_LABELS.createTitle;
  }

  protected addStopover(leg: LegForm): void {
    leg.controls.stopovers.push(createStopoverForm(this.fb));
  }

  protected removeStopover(leg: LegForm, index: number): void {
    leg.controls.stopovers.removeAt(index);
  }

  /**
   * Called when the return date input is committed (blur/picker), not on every
   * keystroke: an emptied return date removes the inbound leg, after confirmation if
   * the leg already holds data.
   */
  protected async onReturnDateCommitted(): Promise<void> {
    const control = this.form.controls.returnDate;
    const inbound = this.form.controls.inbound;
    // A parse error means invalid text, not an empty field: keep everything.
    if (control.value || control.hasError('matDatepickerParse') || inbound.disabled) {
      return;
    }
    if (legHasData(inbound)) {
      const confirmed = await confirm(this.dialog, {
        title: FLIGHT_LABELS.removeInboundTitle,
        message: FLIGHT_LABELS.removeInboundMessage,
        confirmLabel: FLIGHT_LABELS.removeInboundConfirm,
      });
      if (!confirmed) {
        control.setValue(this.lastReturnDate);
        return;
      }
    }
    // Not reset(): non-nullable controls would go back to the stored inbound leg.
    inbound.controls.stopovers.clear();
    inbound.setValue({ direct: true, departureTime: '', arrivalTime: '', stopovers: [] });
    inbound.markAsPristine();
    inbound.markAsUntouched();
    inbound.disable();
  }

  protected async submit(): Promise<void> {
    // Guards implicit submission (Enter) too: it must never save an invalid form.
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const draft = toEntryDraft(this.form.getRawValue(), this.price().total!);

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
