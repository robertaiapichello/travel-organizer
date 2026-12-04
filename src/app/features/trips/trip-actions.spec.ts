import { TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { InMemoryTripRepository } from '../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../core/data/trip.repository';
import { provideItalianDates } from '../../core/i18n/italian-dates';
import { TripStore } from '../../core/state/trip.store';
import { TripActions } from './trip-actions';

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

function type(selector: string, value: string): void {
  const input = document.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
  TestBed.tick();
}

describe('TripActions (dialog wiring)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: TRIP_REPOSITORY, useValue: new InMemoryTripRepository() },
        provideItalianDates(),
        TripActions,
      ],
    });
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  it('adds an entry through the entry dialog, parsing Italian dates', async () => {
    const store = TestBed.inject(TripStore);
    const actions = TestBed.inject(TripActions);
    const trip = await store.createTrip({ name: 'Lisbona', status: 'to-organize', adults: 2 });

    const pending = actions.addEntry(trip);
    await waitFor('app-entry-form-dialog form');
    expect(document.querySelector('app-entry-form-dialog h2')?.textContent).toContain(
      'Nuova destinazione',
    );

    type('input[formcontrolname="origin"]', 'Bari');
    type('input[formcontrolname="destination"]', 'Lisbona');
    type('input[formcontrolname="departureDate"]', '10/05/2026');
    type('input[formcontrolname="returnDate"]', '17/05/2026');
    type('input[formcontrolname="totalPrice"]', '300');
    document
      .querySelector<HTMLButtonElement>('app-entry-form-dialog button[type="submit"]')!
      .click();

    const entry = await pending;
    expect(entry).toMatchObject({
      origin: 'Bari',
      destination: 'Lisbona',
      departureDate: '2026-05-10',
      returnDate: '2026-05-17',
      totalPrice: 300,
      direct: true,
      baggage: 'carry-on',
    });
    expect(store.tripById(trip.id)()?.entries).toHaveLength(1);
    expect((await waitFor('.mat-mdc-snack-bar-label')).textContent).toContain(
      'Destinazione aggiunta',
    );
  });

  it('does not submit when the return date precedes departure', async () => {
    const store = TestBed.inject(TripStore);
    const actions = TestBed.inject(TripActions);
    const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 1 });

    void actions.addEntry(trip);
    await waitFor('app-entry-form-dialog form');

    type('input[formcontrolname="origin"]', 'Bari');
    type('input[formcontrolname="destination"]', 'Roma');
    type('input[formcontrolname="departureDate"]', '10/05/2026');
    type('input[formcontrolname="returnDate"]', '01/05/2026');
    type('input[formcontrolname="totalPrice"]', '50');
    document
      .querySelector<HTMLButtonElement>('app-entry-form-dialog button[type="submit"]')!
      .click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    TestBed.tick();

    expect(document.querySelector('app-entry-form-dialog')).not.toBeNull();
    expect(document.querySelector('mat-error')?.textContent).toContain(
      "Il ritorno non può precedere l'andata",
    );
    expect(store.tripById(trip.id)()?.entries).toEqual([]);
  });
});
