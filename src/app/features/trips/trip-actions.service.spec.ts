import { TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { InMemoryTripRepository } from '../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../core/data/trip.repository';
import { provideItalianDates } from '../../core/i18n/italian-dates.config';
import { AIRPORT_DATASET_LOADER } from '../../core/airports/airport-catalog.service';
import { testAirportDataset } from '../../core/airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../../core/models/test-entries.fixture';
import type { Trip, TripEntry, TripEntryDraft } from '../../core/models/trip.model';
import { UserFacingError } from '../../core/models/user-facing-error.model';
import { TripStore } from '../../core/state/trip.store';
import { EntryFormHarness } from './entry-form-dialog/entry-form.harness';
import { TripActionsService } from './trip-actions.service';
import {
  COMMON_LABELS,
  DESTINATION_LABELS,
  ENTRY_FORM_LABELS,
  TRIP_LABELS,
} from '../../shared/labels.constants';

registerLocaleData(localeIt);

/** Waits until an element matching `selector` appears in the overlay container. */
async function waitFor<T extends Element>(selector: string): Promise<T> {
  for (let i = 0; i < 50; i++) {
    TestBed.tick();
    const el = document.querySelector<T>(selector);
    if (el) {
      return el;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`${selector} not found`);
}

/** Lets dialogs, snack bars and pending promises settle. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const snackBarText = () => document.querySelector('.mat-mdc-snack-bar-label')?.textContent ?? null;
const submitButton = (dialog: string) =>
  document.querySelector<HTMLButtonElement>(`${dialog} button[type="submit"]`)!;

const ENTRY_DRAFT: TripEntryDraft = testEntryDraft();

function type(selector: string, value: string): void {
  const input = document.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
  TestBed.tick();
}

describe('TripActionsService (dialog wiring)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: TRIP_REPOSITORY, useValue: new InMemoryTripRepository() },
        provideItalianDates(),
        { provide: AIRPORT_DATASET_LOADER, useValue: async () => testAirportDataset() },
        TripActionsService,
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove());
  });

  it('adds a round-trip destination through the dialog, parsing Italian dates', async () => {
    const store = TestBed.inject(TripStore);
    const actions = TestBed.inject(TripActionsService);
    const trip = await store.createTrip({ name: 'Praga', status: 'to-organize', adults: 2 });
    const form = new EntryFormHarness(settle);

    const pending = actions.addEntry(trip);
    await waitFor('app-entry-form-dialog form');
    expect(form.dialog().querySelector('h2')?.textContent).toContain(
      DESTINATION_LABELS.createTitle,
    );

    await form.fillValidOneWay();
    await form.type('input[formcontrolname="returnDate"]', '17/05/2026');
    await form.setTime('inbound', 'departureTime', '09:30');
    await form.setTime('inbound', 'arrivalTime', '11:10');
    form.saveButton().click();

    const entry = await pending;
    expect(entry).toEqual({ ...testEntryDraft(), id: expect.any(String) });
    expect(entry?.inbound).toEqual(testLeg('09:30', '11:10'));
    expect(store.tripById(trip.id)()?.entries).toEqual([entry]);
    expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
      DESTINATION_LABELS.added,
    );
  });

  it('keeps Save disabled while the return date precedes departure', async () => {
    const store = TestBed.inject(TripStore);
    const actions = TestBed.inject(TripActionsService);
    const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 1 });
    const form = new EntryFormHarness(settle);

    void actions.addEntry(trip);
    await waitFor('app-entry-form-dialog form');
    expect(form.saveButton().disabled).toBe(true);

    await form.fillValidOneWay();
    await form.type('input[formcontrolname="returnDate"]', '01/05/2026');
    expect(form.saveButton().disabled).toBe(true);
    form.saveButton().click();
    await settle();

    expect(form.dialog()).not.toBeNull();
    expect(form.errors()).toContain(ENTRY_FORM_LABELS.returnBeforeDeparture);
    expect(store.tripById(trip.id)()?.entries).toEqual([]);
  });

  it('keeps the dialog open with the input when the save fails', async () => {
    const store = TestBed.inject(TripStore);
    const actions = TestBed.inject(TripActionsService);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(store, 'createTrip').mockRejectedValue(new Error('quota exceeded'));

    let settled = false;
    void actions.createTrip().then(() => (settled = true));
    await waitFor('app-trip-form-dialog form');
    type('input[formcontrolname="name"]', 'Lisbona');
    document
      .querySelector<HTMLButtonElement>('app-trip-form-dialog button[type="submit"]')!
      .click();

    expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
      'Operazione non riuscita',
    );
    TestBed.tick();
    expect(settled).toBe(false);
    expect(document.querySelector<HTMLInputElement>('input[formcontrolname="name"]')!.value).toBe(
      'Lisbona',
    );
    expect(
      document.querySelector<HTMLButtonElement>('app-trip-form-dialog button[type="submit"]')!
        .disabled,
    ).toBe(false);
  });

  describe('snackbar only after a completed save', () => {
    type Flow = 'createTrip' | 'editTrip' | 'addEntry' | 'editEntry';
    type StoreMethod = 'createTrip' | 'updateTrip' | 'addEntry' | 'updateEntry';

    const flows: { flow: Flow; dialog: string; storeMethod: StoreMethod }[] = [
      { flow: 'createTrip', dialog: 'app-trip-form-dialog', storeMethod: 'createTrip' },
      { flow: 'editTrip', dialog: 'app-trip-form-dialog', storeMethod: 'updateTrip' },
      { flow: 'addEntry', dialog: 'app-entry-form-dialog', storeMethod: 'addEntry' },
      { flow: 'editEntry', dialog: 'app-entry-form-dialog', storeMethod: 'updateEntry' },
    ];

    const closers: Record<string, (dialog: string) => void> = {
      'the Annulla button': (dialog) =>
        [...document.querySelectorAll<HTMLButtonElement>(`${dialog} button`)]
          .find((b) => b.textContent?.trim() === COMMON_LABELS.cancel)!
          .click(),
      Esc: () =>
        document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
        ),
      'a backdrop click': () =>
        document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(),
    };

    async function seed(): Promise<{ trip: Trip; entry: TripEntry }> {
      const store = TestBed.inject(TripStore);
      const trip = await store.createTrip({ name: 'Lisbona', status: 'to-organize', adults: 2 });
      const entry = await store.addEntry(trip.id, ENTRY_DRAFT);
      return { trip: store.tripById(trip.id)()!, entry };
    }

    function start(flow: Flow, trip: Trip, entry: TripEntry): Promise<unknown> {
      const actions = TestBed.inject(TripActionsService);
      switch (flow) {
        case 'createTrip':
          return actions.createTrip();
        case 'editTrip':
          return actions.editTrip(trip);
        case 'addEntry':
          return actions.addEntry(trip);
        case 'editEntry':
          return actions.editEntry(trip, entry);
      }
    }

    for (const { flow, dialog, storeMethod } of flows) {
      for (const [how, close] of Object.entries(closers)) {
        it(`${flow}: closing with ${how} saves nothing and shows no snackbar`, async () => {
          const { trip, entry } = await seed();
          const spy = vi.spyOn(TestBed.inject(TripStore), storeMethod);

          const pending = start(flow, trip, entry);
          await waitFor(`${dialog} form`);
          close(dialog);

          expect(await pending).toBeUndefined();
          await settle();
          expect(document.querySelector(dialog)).toBeNull();
          expect(spy).not.toHaveBeenCalled();
          expect(snackBarText()).toBeNull();
        });
      }
    }

    it('editTrip: a successful save shows "Viaggio aggiornato"', async () => {
      const { trip, entry } = await seed();

      const pending = start('editTrip', trip, entry);
      await waitFor('app-trip-form-dialog form');
      type('input[formcontrolname="name"]', 'Lisbona 2026');
      submitButton('app-trip-form-dialog').click();

      expect(await pending).toMatchObject({ name: 'Lisbona 2026' });
      expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
        TRIP_LABELS.updated,
      );
    });

    it('editEntry: a successful save shows "Destinazione aggiornata"', async () => {
      const { trip, entry } = await seed();

      const pending = start('editEntry', trip, entry);
      await waitFor('app-entry-form-dialog form');
      type('input[formcontrolname="totalPrice"]', '320');
      submitButton('app-entry-form-dialog').click();

      expect(await pending).toMatchObject({ id: entry.id, totalPrice: 320 });
      expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
        DESTINATION_LABELS.updated,
      );
    });

    it('editEntry: a failed save shows the error and keeps the dialog open', async () => {
      const { trip, entry } = await seed();
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.spyOn(TestBed.inject(TripStore), 'updateEntry').mockRejectedValue(new Error('boom'));

      let settled = false;
      void start('editEntry', trip, entry).then(() => (settled = true));
      await waitFor('app-entry-form-dialog form');
      submitButton('app-entry-form-dialog').click();

      expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
        'Operazione non riuscita',
      );
      await settle();
      expect(settled).toBe(false);
      expect(document.querySelector('app-entry-form-dialog')).not.toBeNull();
      expect(submitButton('app-entry-form-dialog').disabled).toBe(false);
    });

    it('editEntry: a failure meant for the user shows its own message', async () => {
      const { trip, entry } = await seed();
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.spyOn(TestBed.inject(TripStore), 'updateEntry').mockRejectedValue(
        new UserFacingError(TRIP_LABELS.tooLarge),
      );

      void start('editEntry', trip, entry);
      await waitFor('app-entry-form-dialog form');
      submitButton('app-entry-form-dialog').click();

      expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
        TRIP_LABELS.tooLarge,
      );
    });
  });
});
