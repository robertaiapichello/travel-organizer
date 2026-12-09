import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AIRPORT_DATASET_LOADER } from '../../../core/airports/airport-catalog.service';
import { TEST_AIRPORTS, testAirportDataset } from '../../../core/airports/test-airports.fixture';
import { provideItalianDates } from '../../../core/i18n/italian-dates.config';
import { testEntryDraft, testLeg } from '../../../core/models/test-entries.fixture';
import type { TripEntry, TripEntryDraft } from '../../../core/models/trip.model';
import { EntryFormDialogComponent, type EntryFormDialogData } from './entry-form-dialog.component';
import type { EntryForm } from './entry-form.util';
import { EntryFormHarness } from './entry-form.harness';
import {
  AIRPORT_FIELD_LABELS,
  COMMON_LABELS,
  DESTINATION_LABELS,
  ENTRY_FORM_LABELS,
  FLIGHT_LABELS,
  PRICE_MODE_LABELS,
} from '../../../shared/labels.constants';
import { PRICE_ENTRY_MODE_KEY } from '../../../core/models/trip-rules.util';
import { STORAGE_PREFIX } from '../../../core/utils/stored-choice.util';

registerLocaleData(localeIt);

const ENTRY: TripEntry = { ...testEntryDraft(), id: 'e1' };

describe('EntryFormDialogComponent', () => {
  let fixture: ComponentFixture<EntryFormDialogComponent>;
  let dialogRef: { close: ReturnType<typeof vi.fn>; disableClose: boolean };
  let save: ReturnType<typeof vi.fn<(draft: TripEntryDraft) => Promise<TripEntry>>>;
  let form: EntryFormHarness;

  async function setup(entry?: TripEntry, adults = 1): Promise<void> {
    dialogRef = { close: vi.fn(), disableClose: false };
    save = vi.fn<(draft: TripEntryDraft) => Promise<TripEntry>>();
    const data: EntryFormDialogData = { entry, adults, save };
    TestBed.configureTestingModule({
      imports: [EntryFormDialogComponent],
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
        provideItalianDates(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: AIRPORT_DATASET_LOADER, useValue: async () => testAirportDataset() },
        // Overlays (confirm dialog) then close without waiting for exit animations.
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    fixture = TestBed.createComponent(EntryFormDialogComponent);
    // Attached to the document, as autocomplete panels and confirm dialogs need it.
    document.body.appendChild(fixture.nativeElement);
    form = new EntryFormHarness(
      async () => {
        for (let i = 0; i < 3; i++) {
          // A macrotask too: overlay events are dispatched asynchronously.
          await new Promise((resolve) => setTimeout(resolve, 5));
          await fixture.whenStable();
          fixture.detectChanges();
        }
      },
      () => fixture.nativeElement as HTMLElement,
    );
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => localStorage.clear());

  afterEach(() => {
    fixture?.nativeElement.remove();
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove());
  });

  const hint = (leg: 'outbound' | 'inbound') =>
    form.section(leg)?.querySelector('mat-hint.total')?.textContent?.replace(/\s+/g, ' ').trim();

  describe('new destination', () => {
    beforeEach(() => setup());

    it('shows the "Nuova destinazione" title and only the "Andata" section', () => {
      expect(form.dialog().querySelector('h2')?.textContent).toContain(
        DESTINATION_LABELS.createTitle,
      );
      expect(form.section('outbound')?.querySelector('h3')?.textContent).toBe(
        FLIGHT_LABELS.outbound,
      );
      expect(form.section('inbound')).toBeNull();
    });

    it('marks required fields with an asterisk', () => {
      const required = [...form.dialog().querySelectorAll('mat-form-field')]
        .filter((f) => f.querySelector('.mat-mdc-form-field-required-marker'))
        .map((f) => f.querySelector('mat-label')?.textContent?.trim());
      expect(required).toEqual([
        ENTRY_FORM_LABELS.origin,
        ENTRY_FORM_LABELS.destination,
        ENTRY_FORM_LABELS.departureDate,
        FLIGHT_LABELS.departureTime,
        FLIGHT_LABELS.arrivalTime,
        ENTRY_FORM_LABELS.totalPrice,
      ]);
    });

    it('keeps Save disabled until every required field is valid', async () => {
      expect(form.saveButton().disabled).toBe(true);
      await form.fillValidOneWay();
      expect(form.saveButton().disabled).toBe(false);

      await form.setTime('outbound', 'arrivalTime', '');
      expect(form.saveButton().disabled).toBe(true);
      expect(form.errors(form.section('outbound')!)).toEqual([FLIGHT_LABELS.timeRequired]);
    });

    it('shows the leg total duration live, with "+1" for an overnight arrival', async () => {
      await form.fillValidOneWay();
      expect(hint('outbound')).toBe('Durata totale: 1h 40min');

      await form.setTime('outbound', 'departureTime', '23:30');
      await form.setTime('outbound', 'arrivalTime', '01:10');
      expect(hint('outbound')).toBe('Durata totale: 1h 40min · arrivo +1');
    });

    it('rejects the same airport as origin and destination', async () => {
      await form.fillValidOneWay();
      await form.pickAirport(ENTRY_FORM_LABELS.destination, 'bri', 'BRI');

      expect(form.saveButton().disabled).toBe(true);
      expect(form.errors()).toContain(AIRPORT_FIELD_LABELS.sameAirport);
    });

    it('rejects typed text that was not picked from the list', async () => {
      await form.fillValidOneWay();
      await form.type('app-airport-field input', 'Bari');

      expect(form.saveButton().disabled).toBe(true);
      expect(form.errors()).toContain(AIRPORT_FIELD_LABELS.notSelected);
    });

    it('adds the "Ritorno" section when a return date is set', async () => {
      await form.fillValidOneWay();
      await form.type('input[formcontrolname="returnDate"]', '17/05/2026');

      expect(form.section('inbound')?.querySelector('h3')?.textContent).toBe(FLIGHT_LABELS.inbound);
      expect(form.saveButton().disabled).toBe(true);

      await form.setTime('inbound', 'departureTime', '09:30');
      await form.setTime('inbound', 'arrivalTime', '11:10');
      expect(form.saveButton().disabled).toBe(false);
      expect(hint('inbound')).toBe('Durata totale: 1h 40min');
    });

    it('removes an empty inbound leg without asking when the return date is cleared', async () => {
      await form.fillValidOneWay();
      await form.type('input[formcontrolname="returnDate"]', '17/05/2026');
      expect(form.section('inbound')).not.toBeNull();
      await form.type('input[formcontrolname="returnDate"]', '');

      expect(document.querySelector('app-confirm-dialog')).toBeNull();
      expect(form.section('inbound')).toBeNull();
      expect(form.saveButton().disabled).toBe(false);
    });

    it('manages stopovers with live layover and total, cleared by "Diretto"', async () => {
      await form.fillValidOneWay();
      await form.setTime('outbound', 'arrivalTime', '12:30');
      await form.toggleDirect('outbound');
      // Direct off with no stopovers: allowed ("stops unknown").
      expect(form.saveButton().disabled).toBe(false);

      await form.clickButton(FLIGHT_LABELS.addStopover);
      const stopover = () => form.section('outbound')!.querySelector('fieldset.stopover')!;
      expect(stopover().querySelector('legend')?.textContent).toContain('Scalo 1');
      expect(form.saveButton().disabled).toBe(true);

      await form.pickAirport(FLIGHT_LABELS.stopoverAirport, 'fiumicino', 'FCO', stopover());
      await form.type('input[formcontrolname="arrivalTime"]', '08:05', stopover());
      await form.type('input[formcontrolname="departureTime"]', '10:00', stopover());

      expect(stopover().querySelector('.layover')?.textContent?.trim()).toBe('Sosta: 1h 55min');
      expect(hint('outbound')).toBe('Durata totale: 5h 30min');
      expect(form.saveButton().disabled).toBe(false);

      stopover().querySelector<HTMLButtonElement>('button[aria-label="Rimuovi scalo 1"]')!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(form.section('outbound')!.querySelector('fieldset.stopover')).toBeNull();

      await form.clickButton(FLIGHT_LABELS.addStopover);
      await form.toggleDirect('outbound');
      expect(form.section('outbound')!.querySelector('fieldset.stopover')).toBeNull();
    });

    it('rejects a leg longer than 48 hours', async () => {
      await form.fillValidOneWay();
      await form.toggleDirect('outbound');
      // 07:00 -> 06:00 -> 05:00 -> 04:00 -> 03:00 -> 08:40: four steps of 23 h each.
      for (const iata of ['FCO', 'ZRH']) {
        await form.clickButton(FLIGHT_LABELS.addStopover);
        const all = form.section('outbound')!.querySelectorAll('fieldset.stopover');
        const stop = all[all.length - 1];
        await form.pickAirport(FLIGHT_LABELS.stopoverAirport, iata.toLowerCase(), iata, stop);
      }
      const stops = form.section('outbound')!.querySelectorAll('fieldset.stopover');
      await form.type('input[formcontrolname="arrivalTime"]', '06:00', stops[0]);
      await form.type('input[formcontrolname="departureTime"]', '05:00', stops[0]);
      await form.type('input[formcontrolname="arrivalTime"]', '04:00', stops[1]);
      await form.type('input[formcontrolname="departureTime"]', '03:00', stops[1]);

      expect(form.saveButton().disabled).toBe(true);
      expect(form.errors(form.section('outbound')!)).toContain(FLIGHT_LABELS.tooLong);
    });

    it('requires the return to depart after the outbound arrival (same date)', async () => {
      await form.fillValidOneWay();
      await form.type('input[formcontrolname="returnDate"]', '10/05/2026');
      await form.setTime('inbound', 'departureTime', '08:00');
      await form.setTime('inbound', 'arrivalTime', '09:40');

      expect(form.saveButton().disabled).toBe(true);
      expect(form.errors(form.section('inbound')!)).toEqual([FLIGHT_LABELS.inboundBeforeOutbound]);

      await form.setTime('inbound', 'departureTime', '19:00');
      await form.setTime('inbound', 'arrivalTime', '20:40');
      expect(form.saveButton().disabled).toBe(false);
    });

    describe('Link field', () => {
      const LINK_ERROR = ENTRY_FORM_LABELS.linkInvalid;
      const linkInput = () =>
        form.dialog().querySelector<HTMLInputElement>('input[formcontrolname="link"]')!;
      const linkErrors = () => form.errors(linkInput().closest('mat-form-field')!);

      /** Types without leaving the field (no blur). */
      async function typeLink(value: string): Promise<void> {
        linkInput().value = value;
        linkInput().dispatchEvent(new Event('input'));
        await form.settle();
      }

      async function blurLink(): Promise<void> {
        linkInput().dispatchEvent(new Event('blur'));
        await form.settle();
      }

      it('shows its error only after the field loses focus, Save disabled meanwhile', async () => {
        await form.fillValidOneWay();

        await typeLink('www.example');
        expect(linkErrors()).toEqual([]);
        expect(form.saveButton().disabled).toBe(true);

        await blurLink();
        expect(linkErrors()).toEqual([LINK_ERROR]);
        expect(form.saveButton().disabled).toBe(true);

        // Once touched, the error follows the value while typing.
        await typeLink('https://www.example.com');
        expect(linkErrors()).toEqual([]);
        expect(form.saveButton().disabled).toBe(false);
        await typeLink('ftp://x');
        expect(linkErrors()).toEqual([LINK_ERROR]);
        expect(form.saveButton().disabled).toBe(true);
      });

      it('accepts an empty link', async () => {
        await form.fillValidOneWay();
        await typeLink('nope');
        await typeLink('');
        await blurLink();
        expect(linkErrors()).toEqual([]);
        expect(form.saveButton().disabled).toBe(false);
      });

      it('keeps showing errors of the other fields while typing (touched or dirty)', async () => {
        const price = form
          .dialog()
          .querySelector<HTMLInputElement>('input[formcontrolname="totalPrice"]')!;
        price.value = '-1';
        price.dispatchEvent(new Event('input'));
        await form.settle();
        expect(form.errors(price.closest('mat-form-field')!)).toEqual([
          ENTRY_FORM_LABELS.priceNegative,
        ]);
      });
    });

    it('does not save an invalid form on implicit submission (Enter)', async () => {
      form.dialog().querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(save).not.toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('saves the airports and legs, disabling Save while saving', async () => {
      let resolve!: (entry: TripEntry) => void;
      save.mockReturnValue(new Promise<TripEntry>((r) => (resolve = r)));
      await form.fillValidOneWay();

      form.saveButton().click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(save).toHaveBeenCalledWith({
        origin: TEST_AIRPORTS.BRI,
        destination: TEST_AIRPORTS.PRG,
        departureDate: '2026-05-10',
        returnDate: undefined,
        outbound: testLeg('07:00', '08:40'),
        inbound: undefined,
        totalPrice: 300,
        baggage: 'carry-on',
        notes: undefined,
        link: undefined,
      });
      expect(form.saveButton().disabled).toBe(true);

      resolve(ENTRY);
      await fixture.whenStable();
      expect(dialogRef.close).toHaveBeenCalledWith(ENTRY);
    });
  });

  describe('turning "Diretto" on', () => {
    beforeEach(() => setup());

    const formValue = () =>
      (fixture.componentInstance as unknown as { form: EntryForm }).form.getRawValue();
    const toggleChecked = (leg: 'outbound' | 'inbound') =>
      form.section(leg)!.querySelector('mat-slide-toggle button')!.getAttribute('aria-checked');
    const stopovers = (leg: 'outbound' | 'inbound') =>
      form.section(leg)?.querySelectorAll('fieldset.stopover') ?? [];
    const confirmDialog = () => document.querySelector<HTMLElement>('app-confirm-dialog');

    /** A one-way destination whose outbound leg has one stopover with an airport and a time. */
    async function withFilledStopover(leg: 'outbound' | 'inbound' = 'outbound'): Promise<void> {
      await form.fillValidOneWay();
      if (leg === 'inbound') {
        await form.type('input[formcontrolname="returnDate"]', '17/05/2026');
        await form.setTime('inbound', 'departureTime', '09:30');
        await form.setTime('inbound', 'arrivalTime', '13:10');
      }
      await form.toggleDirect(leg);
      await form.clickButton(FLIGHT_LABELS.addStopover, form.section(leg)!);
      await form.pickAirport(FLIGHT_LABELS.stopoverAirport, 'fiumicino', 'FCO', stopovers(leg)[0]);
      await form.type('input[formcontrolname="arrivalTime"]', '10:30', stopovers(leg)[0]);
    }

    it('asks when stopovers hold data, and clears them once confirmed', async () => {
      await withFilledStopover();
      await form.toggleDirect('outbound');

      expect(confirmDialog()?.textContent).toContain(
        'Passando a volo diretto verranno eliminati gli scali inseriti. Continuare?',
      );
      await form.clickButton(FLIGHT_LABELS.switchToDirectConfirm, confirmDialog()!);

      expect(confirmDialog()).toBeNull();
      expect(toggleChecked('outbound')).toBe('true');
      expect(stopovers('outbound')).toHaveLength(0);
      expect(formValue().outbound).toMatchObject({ direct: true, stopovers: [] });
    });

    const cancellers: Record<string, () => Promise<void>> = {
      'the Annulla button': () => form.clickButton(COMMON_LABELS.cancel, confirmDialog()!),
      Esc: async () => {
        document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
        );
      },
      'a backdrop click': async () =>
        document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(),
    };

    for (const [how, cancel] of Object.entries(cancellers)) {
      it(`cancelling with ${how} turns the toggle back off and keeps the stopovers`, async () => {
        await withFilledStopover();
        const before = formValue();

        await form.toggleDirect('outbound');
        expect(confirmDialog()).not.toBeNull();
        await cancel();
        await form.settle();

        expect(confirmDialog()).toBeNull();
        expect(toggleChecked('outbound')).toBe('false');
        expect(formValue()).toEqual(before);
        expect(stopovers('outbound')).toHaveLength(1);
        expect(
          stopovers('outbound')[0].querySelector<HTMLInputElement>('app-airport-field input')!
            .value,
        ).toBe('FCO – Roma, Italia');
      });
    }

    it('clears empty stopover rows without asking', async () => {
      await form.fillValidOneWay();
      await form.toggleDirect('outbound');
      await form.clickButton(FLIGHT_LABELS.addStopover);
      await form.clickButton(FLIGHT_LABELS.addStopover);

      await form.toggleDirect('outbound');

      expect(confirmDialog()).toBeNull();
      expect(toggleChecked('outbound')).toBe('true');
      expect(formValue().outbound.stopovers).toEqual([]);
    });

    it('behaves the same on the return leg', async () => {
      await withFilledStopover('inbound');
      const before = formValue();

      await form.toggleDirect('inbound');
      await form.clickButton(COMMON_LABELS.cancel, confirmDialog()!);
      expect(toggleChecked('inbound')).toBe('false');
      expect(formValue()).toEqual(before);

      await form.toggleDirect('inbound');
      await form.clickButton(FLIGHT_LABELS.switchToDirectConfirm, confirmDialog()!);
      expect(toggleChecked('inbound')).toBe('true');
      expect(formValue().inbound.stopovers).toEqual([]);
      // The outbound leg is not affected.
      expect(formValue().outbound).toEqual(before.outbound);
    });
  });

  describe('existing round-trip destination', () => {
    beforeEach(() => setup(ENTRY));

    it('is valid as stored and shows both sections', () => {
      expect(form.saveButton().disabled).toBe(false);
      expect(form.section('outbound')).not.toBeNull();
      expect(form.section('inbound')).not.toBeNull();
      expect(form.dialog().querySelector('app-airport-field input')).toHaveProperty(
        'value',
        'BRI – Bari, Italia',
      );
    });

    it('asks before removing an inbound leg with data; "Annulla" keeps it', async () => {
      await form.type('input[formcontrolname="returnDate"]', '');

      const confirmDialog = document.querySelector<HTMLElement>('app-confirm-dialog')!;
      expect(confirmDialog.textContent).toContain(FLIGHT_LABELS.removeInboundTitle);
      await form.clickButton(COMMON_LABELS.cancel, confirmDialog);

      expect(form.section('inbound')).not.toBeNull();
      expect(
        form.dialog().querySelector<HTMLInputElement>('input[formcontrolname="returnDate"]')!.value,
      ).toBe('17/05/2026');
      expect(form.saveButton().disabled).toBe(false);
    });

    it('removes the inbound leg once confirmed, and saves a one-way destination', async () => {
      save.mockResolvedValue(ENTRY);
      await form.type('input[formcontrolname="returnDate"]', '');
      await form.clickButton(
        FLIGHT_LABELS.removeInboundConfirm,
        document.querySelector('app-confirm-dialog')!,
      );

      expect(form.section('inbound')).toBeNull();
      form.saveButton().click();
      await fixture.whenStable();

      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ returnDate: undefined, inbound: undefined }),
      );
    });

    it('does not bring back the removed inbound data with a new return date', async () => {
      await form.type('input[formcontrolname="returnDate"]', '');
      await form.clickButton(
        FLIGHT_LABELS.removeInboundConfirm,
        document.querySelector('app-confirm-dialog')!,
      );
      await form.type('input[formcontrolname="returnDate"]', '18/05/2026');

      const departure = form
        .section('inbound')!
        .querySelector<HTMLInputElement>('input[formcontrolname="departureTime"]')!;
      expect(departure.value).toBe('');
      expect(form.saveButton().disabled).toBe(true);
    });
  });
  describe('price entry mode', () => {
    const priceInput = () =>
      form.dialog().querySelector<HTMLInputElement>('input[formcontrolname="totalPrice"]')!;
    const modeToggle = () =>
      form.dialog().querySelector('mat-button-toggle-group[data-control="price-entry-mode"]');
    const priceHint = () =>
      form.dialog().querySelector('mat-hint.equivalent')?.textContent?.replace(/\s+/g, ' ').trim();
    const chooseMode = async (label: string) => {
      const button = [...modeToggle()!.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label,
      )!;
      button.click();
      await form.settle();
    };
    const submit = async () => {
      form.saveButton().click();
      await fixture.whenStable();
    };
    const stored = () => localStorage.getItem(STORAGE_PREFIX + PRICE_ENTRY_MODE_KEY);

    it('is hidden for a trip with one adult', async () => {
      await setup(undefined, 1);
      expect(modeToggle()).toBeNull();
    });

    it('saves a price typed per adult as the total, with a live hint', async () => {
      await setup(undefined, 3);
      save.mockResolvedValue(ENTRY);
      await form.fillValidOneWay();
      await chooseMode(PRICE_MODE_LABELS.perAdult);
      expect(stored()).toBe('per-adult');
      await form.type('input[formcontrolname="totalPrice"]', '33.33');

      expect(form.dialog().textContent).toContain(ENTRY_FORM_LABELS.perAdultPrice);
      expect(priceHint()).toBe(`= 99,99 € ${PRICE_MODE_LABELS.totalHint}`);
      await submit();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ totalPrice: 99.99 }));
    });

    it('shows the price per adult while typing the total', async () => {
      await setup(undefined, 3);
      await form.fillValidOneWay();
      expect(priceHint()).toBe(`= 100,00 € ${PRICE_MODE_LABELS.perAdultHint}`);
    });

    it('starts in the last chosen mode', async () => {
      localStorage.setItem(STORAGE_PREFIX + PRICE_ENTRY_MODE_KEY, 'per-adult');
      await setup({ ...ENTRY, totalPrice: 300 }, 3);
      expect(priceInput().value).toBe('100');
      expect(priceHint()).toBe(`= 300,00 € ${PRICE_MODE_LABELS.totalHint}`);
    });

    it('falls back to the total for an invalid stored mode', async () => {
      localStorage.setItem(STORAGE_PREFIX + PRICE_ENTRY_MODE_KEY, 'bogus');
      await setup({ ...ENTRY, totalPrice: 300 }, 3);
      expect(priceInput().value).toBe('300');
    });

    it('keeps the stored total exactly when the price is not edited', async () => {
      localStorage.setItem(STORAGE_PREFIX + PRICE_ENTRY_MODE_KEY, 'per-adult');
      await setup({ ...ENTRY, totalPrice: 100 }, 3);
      save.mockResolvedValue(ENTRY);
      expect(priceInput().value).toBe('33.33');

      await chooseMode(PRICE_MODE_LABELS.total);
      expect(priceInput().value).toBe('100');
      await chooseMode(PRICE_MODE_LABELS.perAdult);
      await submit();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ totalPrice: 100 }));
    });

    it('recomputes the total once the price is edited after a mode change', async () => {
      await setup({ ...ENTRY, totalPrice: 100 }, 3);
      save.mockResolvedValue(ENTRY);
      await chooseMode(PRICE_MODE_LABELS.perAdult);
      await form.type('input[formcontrolname="totalPrice"]', '40');
      await submit();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ totalPrice: 120 }));
    });
  });
});
