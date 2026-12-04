import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { TEST_AIRPORTS } from '../../../core/airports/test-airports';
import { InMemoryTripRepository } from '../../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../../core/data/trip.repository';
import { provideItalianDates } from '../../../core/i18n/italian-dates';
import { testEntryDraft, testLeg } from '../../../core/models/test-entries';
import type { Trip, TripEntry } from '../../../core/models/trip.model';
import { STORAGE_PREFIX } from '../../../core/utils/stored-choice';
import { TripActions } from '../trip-actions';
import { ENTRY_GROUPING_KEY, ENTRY_VIEW_KEY, TripDetailPage } from './trip-detail-page';

registerLocaleData(localeIt);

function entry(id: string, departureDate: string, overrides: Partial<TripEntry> = {}): TripEntry {
  return {
    ...testEntryDraft({ departureDate, returnDate: undefined, inbound: undefined }),
    id,
    ...overrides,
  };
}

// Destinations in February/March 2027, deliberately stored out of order.
const ENTRIES: TripEntry[] = [
  entry('london', '2027-03-05', { destination: TEST_AIRPORTS.LHR, totalPrice: 250 }),
  entry('prague-cheap', '2027-02-12', { totalPrice: 120 }),
  entry('prague', '2027-02-12', {
    totalPrice: 300,
    returnDate: '2027-02-15',
    inbound: testLeg('09:30', '11:10'),
    notes: 'Castello di sera',
  }),
  entry('zurich', '2027-02-20', { destination: TEST_AIRPORTS.ZRH, totalPrice: 180 }),
];

const TRIP: Trip = {
  id: 't1',
  name: 'Primavera',
  status: 'to-organize',
  adults: 2,
  entries: ENTRIES,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('TripDetailPage', () => {
  let fixture: ComponentFixture<TripDetailPage>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [TripDetailPage],
      providers: [
        provideRouter([]),
        provideItalianDates(),
        TripActions,
        { provide: TRIP_REPOSITORY, useValue: new InMemoryTripRepository([TRIP]) },
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  async function render(trip: Trip = TRIP): Promise<HTMLElement> {
    if (trip !== TRIP) {
      TestBed.overrideProvider(TRIP_REPOSITORY, { useValue: new InMemoryTripRepository([trip]) });
    }
    fixture = TestBed.createComponent(TripDetailPage);
    fixture.componentRef.setInput('id', trip.id);
    await settle();
    return el();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const text = (node: Element | null | undefined) =>
    node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  /** Card prices in display order. */
  const cardPrices = () =>
    [...el().querySelectorAll('app-entry-card .price')].map((p) => text(p).split(' totale')[0]);

  /** Entry ids of the table rows, in order. */
  const rowIds = () =>
    [...el().querySelectorAll('tr[data-entry]')].map((row) => row.getAttribute('data-entry'));

  const headings = () => [...el().querySelectorAll('h3.group-heading')].map(text);
  const countText = () => text(el().querySelector('.count'));

  async function toggle(control: string, label: string): Promise<void> {
    const button = [
      ...el().querySelectorAll<HTMLButtonElement>(`[data-control="${control}"] button`),
    ].find((b) => text(b) === label);
    if (!button) {
      throw new Error(`Toggle "${label}" not found in ${control}`);
    }
    button.click();
    await settle();
  }

  async function search(query: string): Promise<void> {
    const input = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  async function setRange(which: 'from' | 'to', value: string): Promise<void> {
    const input = el().querySelector<HTMLInputElement>(`input[data-range="${which}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));
    await settle();
  }

  async function clickButton(label: string): Promise<void> {
    const button = [...el().querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => text(b) === label || b.getAttribute('aria-label') === label,
    );
    if (!button) {
      throw new Error(`Button "${label}" not found`);
    }
    button.click();
    await settle();
  }

  describe('view switch', () => {
    it('shows cards by default, chronologically and cheapest first on the same day', async () => {
      await render();
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
      expect(el().querySelector('app-entry-table')).toBeNull();
      expect(cardPrices()).toEqual(['120,00 €', '300,00 €', '180,00 €', '250,00 €']);
    });

    it('switches to a table with one row per destination and remembers the choice', async () => {
      await render();
      await toggle('view', 'Tabella');

      expect(el().querySelector('app-entry-card')).toBeNull();
      expect(rowIds()).toEqual(['prague-cheap', 'prague', 'zurich', 'london']);
      expect(localStorage.getItem(`${STORAGE_PREFIX}${ENTRY_VIEW_KEY}`)).toBe('table');
    });

    it('starts from the stored view and grouping; ignores unknown stored values', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_VIEW_KEY}`, 'table');
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'month');
      await render();
      expect(el().querySelectorAll('app-entry-table')).toHaveLength(2);

      fixture.destroy();
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_VIEW_KEY}`, 'grid');
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'week');
      await render();
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
      expect(headings()).toEqual([]);
    });
  });

  describe('table', () => {
    it('has column headers, sorts with aria-sort and keeps sorting across groups', async () => {
      await render();
      await toggle('view', 'Tabella');
      const headers = [...el().querySelectorAll('th[mat-header-cell]')];
      expect(headers.map(text).slice(0, 8)).toEqual([
        'Destinazione',
        'Partenza',
        'Ritorno',
        'Durata andata',
        'Durata ritorno',
        'Scali',
        'Bagaglio',
        'Prezzo',
      ]);
      const price = headers[7] as HTMLElement;
      expect(price.getAttribute('aria-sort')).toBe('none');

      price.click();
      await settle();
      expect(price.getAttribute('aria-sort')).toBe('ascending');
      expect(rowIds()).toEqual(['prague-cheap', 'zurich', 'london', 'prague']);

      price.click();
      await settle();
      expect(price.getAttribute('aria-sort')).toBe('descending');
      expect(rowIds()).toEqual(['prague', 'london', 'zurich', 'prague-cheap']);

      // The sort applies inside each group.
      await toggle('grouping', 'Per mese');
      expect(rowIds()).toEqual(['prague', 'zurich', 'prague-cheap', 'london']);
    });

    it('sorts missing return dates last', async () => {
      await render();
      await toggle('view', 'Tabella');
      const ret = [...el().querySelectorAll<HTMLElement>('th[mat-header-cell]')][2];
      ret.click();
      await settle();
      ret.click();
      await settle();
      expect(rowIds()[0]).toBe('prague');
    });

    it('shows durations, connections and the price per adult with the toggle', async () => {
      await render();
      await toggle('view', 'Tabella');
      const row = el().querySelector('tr[data-entry="prague"]')!;
      const cells = [...row.querySelectorAll('td')].map(text);

      expect(cells.slice(0, 8)).toEqual([
        'Bari → Praga',
        '12/02/2027 07:00',
        '15/02/2027 09:30',
        '1h 40min',
        '1h 40min',
        'Andata direttaRitorno diretto', // one block per leg, see below
        'Bagaglio a mano',
        '300,00 €',
      ]);
      expect([...row.querySelectorAll('.mat-column-connection .line')].map(text)).toEqual([
        'Andata diretta',
        'Ritorno diretto',
      ]);
      expect(text(el().querySelector('tr[data-entry="london"] td:nth-of-type(3)'))).toBe(
        'Solo andata',
      );

      await toggle('price', 'Per adulto');
      const updated = el().querySelector('tr[data-entry="prague"]')!;
      expect(text(updated.querySelectorAll('td')[7])).toBe('150,00 €');
    });

    it('labels the row actions with the destination', async () => {
      await render();
      await toggle('view', 'Tabella');
      const labels = [...el().querySelectorAll('tr[data-entry="zurich"] button')].map((b) =>
        b.getAttribute('aria-label'),
      );
      expect(labels).toEqual(['Modifica destinazione BRI → ZRH', 'Elimina destinazione BRI → ZRH']);
    });
  });

  describe('grouping', () => {
    it('groups by month with headings and counts, in both views', async () => {
      await render();
      await toggle('grouping', 'Per mese');

      expect(headings()).toEqual(['febbraio 2027 · 3 destinazioni', 'marzo 2027 · 1 destinazione']);
      expect(el().querySelector('h3.group-heading')!.tagName).toBe('H3');
      const firstGroup = el().querySelector('section.group')!;
      expect(firstGroup.getAttribute('aria-labelledby')).toBe('group-2027-02');
      expect(firstGroup.querySelectorAll('app-entry-card')).toHaveLength(3);

      await toggle('view', 'Tabella');
      expect(headings()).toHaveLength(2);
      expect(
        [...el().querySelectorAll('app-entry-table table')].map((t) =>
          t.getAttribute('aria-label'),
        ),
      ).toEqual(['febbraio 2027 · 3 destinazioni', 'marzo 2027 · 1 destinazione']);
      expect(localStorage.getItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`)).toBe('month');
    });

    it('groups by day; "Nessuno" removes the headings', async () => {
      await render();
      await toggle('grouping', 'Per giorno');
      expect(headings()).toEqual([
        'ven 12 feb 2027 · 2 destinazioni',
        'sab 20 feb 2027 · 1 destinazione',
        'ven 5 mar 2027 · 1 destinazione',
      ]);

      await toggle('grouping', 'Nessuno');
      expect(headings()).toEqual([]);
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
    });
  });

  describe('filters', () => {
    it('shows no count without filters', async () => {
      await render();
      expect(countText()).toBe('');
    });

    it('searches destinations (accent-insensitive) and shows "N di M destinazioni"', async () => {
      await render();
      await toggle('view', 'Tabella');
      await search('PRÀGA');
      expect(rowIds()).toEqual(['prague-cheap', 'prague']);
      expect(countText()).toBe('2 di 4 destinazioni');

      await clickButton('Cancella ricerca');
      expect(rowIds()).toHaveLength(4);
      expect(countText()).toBe('');
    });

    it('combines search AND date range, then groups', async () => {
      await render();
      await toggle('view', 'Tabella');
      await toggle('grouping', 'Per mese');

      await search('praga zurigo londra');
      expect(rowIds()).toHaveLength(4);

      await setRange('from', '13/02/2027');
      expect(rowIds()).toEqual(['zurich', 'london']);
      expect(headings()).toEqual(['febbraio 2027 · 1 destinazione', 'marzo 2027 · 1 destinazione']);

      await setRange('to', '28/02/2027');
      expect(rowIds()).toEqual(['zurich']);
      expect(countText()).toBe('1 di 4 destinazioni');

      await clickButton('Azzera intervallo di date');
      expect(rowIds()).toHaveLength(4);
      expect(countText()).toBe('4 di 4 destinazioni'); // the search is still active
    });

    it('includes both range bounds', async () => {
      await render();
      await toggle('view', 'Tabella');
      await setRange('from', '12/02/2027');
      await setRange('to', '20/02/2027');
      expect(rowIds()).toEqual(['prague-cheap', 'prague', 'zurich']);
    });

    it('shows "Nessuna destinazione trovata" and resets search and range', async () => {
      await render();
      await search('castello');
      await setRange('from', '01/03/2027');

      expect(text(el().querySelector('.no-results .message'))).toBe('Nessuna destinazione trovata');
      expect(countText()).toBe('0 di 4 destinazioni');

      await clickButton('Azzera filtri');
      expect(el().querySelector('.no-results')).toBeNull();
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
      expect(el().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
      expect(el().querySelector<HTMLInputElement>('input[data-range="from"]')!.value).toBe('');
      expect(countText()).toBe('');
    });

    it('does not persist search and range', async () => {
      await render();
      await search('praga');
      await setRange('from', '13/02/2027');
      expect(Object.keys(localStorage).sort()).toEqual([
        `${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`,
        `${STORAGE_PREFIX}${ENTRY_VIEW_KEY}`,
      ]);
    });

    it('labels the search, range and toggle controls', async () => {
      await render();
      const labels = [...el().querySelectorAll('.browse mat-label')].map(text);
      expect(labels).toEqual(['Cerca destinazione', 'Dal', 'Al']);
      expect(
        [...el().querySelectorAll('mat-button-toggle-group')].map((g) =>
          g.getAttribute('aria-label'),
        ),
      ).toEqual(['Vista', 'Raggruppa', 'Visualizzazione prezzi']);
    });
  });

  describe('accessibility', () => {
    it('sorts from the keyboard (Enter on a column header)', async () => {
      await render();
      await toggle('view', 'Tabella');
      const price = [...el().querySelectorAll<HTMLElement>('th[mat-header-cell]')][7];

      // MatSortHeader reads keyCode (13 = Enter).
      price.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }),
      );
      await settle();

      expect(price.getAttribute('aria-sort')).toBe('ascending');
      expect(rowIds()[0]).toBe('prague-cheap');
    });

    it('keeps the table scroll region focusable and labelled', async () => {
      await render();
      await toggle('view', 'Tabella');

      const region = el().querySelector('.table-scroll')!;
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('aria-label')).toBe('Destinazioni');
    });

    it('keeps a valid heading outline: h2 section, h3 groups, h4 legs inside groups', async () => {
      await render();
      const levels = () =>
        [...el().querySelectorAll('h2, h3, h4')].map((h) => `${h.tagName} ${text(h)}`);

      expect(levels()).toEqual(['H2 Destinazioni', 'H3 Andata', 'H3 Ritorno']);

      await toggle('grouping', 'Per mese');
      expect(levels()).toEqual([
        'H2 Destinazioni',
        'H3 febbraio 2027 · 3 destinazioni',
        'H4 Andata',
        'H4 Ritorno',
        'H3 marzo 2027 · 1 destinazione',
      ]);
    });

    it('announces the result count politely', async () => {
      await render();
      expect(el().querySelector('.count')!.getAttribute('role')).toBe('status');
    });

    it('explains an invalid typed date', async () => {
      await render();
      await setRange('from', '31/02/2027');
      expect([...el().querySelectorAll('mat-error')].map(text)).toEqual([
        'Data non valida (gg/mm/aaaa)',
      ]);
      // An invalid bound does not filter.
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
    });
  });

  it('keeps the "no destinations yet" message, without browse controls, for an empty trip', async () => {
    await render({ ...TRIP, entries: [] });
    expect(el().querySelector('.browse')).toBeNull();
    expect(text(el().querySelector('.message'))).toContain('Nessuna destinazione.');
  });
});
