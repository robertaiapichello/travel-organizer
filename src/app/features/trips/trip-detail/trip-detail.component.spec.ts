import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { ROUTE_TEST_AIRPORTS, TEST_AIRPORTS } from '../../../core/airports/test-airports.fixture';
import { InMemoryTripRepository } from '../../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../../core/data/trip.repository';
import { provideItalianDates } from '../../../core/i18n/italian-dates.config';
import { testEntryDraft, testLeg, testRouteEntry } from '../../../core/models/test-entries.fixture';
import { TripStore } from '../../../core/state/trip.store';
import type { Trip, TripEntry } from '../../../core/models/trip.model';
import { STORAGE_PREFIX } from '../../../core/utils/stored-choice.util';
import { TripActionsService } from '../trip-actions.service';
import { deliveredText, fakeExport } from '../export/export-fakes.fixture';
import { TripExportService } from '../export/trip-export.service';
import { ENTRY_GROUPING_KEY, ENTRY_SORT_KEY } from '../../../core/models/entry-filters.util';
import { TripDetailComponent } from './trip-detail.component';
import {
  COMMON_LABELS,
  DESTINATION_LABELS,
  ENTRY_BROWSE_LABELS,
  CAROUSEL_LABELS,
  EXPORT_LABELS,
  filteredExportHint,
  optionLabel,
  PRICE_MODE_LABELS,
  routeCarouselLabel,
} from '../../../shared/labels.constants';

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

describe('TripDetailComponent', () => {
  let fixture: ComponentFixture<TripDetailComponent>;
  let exportFake: ReturnType<typeof fakeExport>;

  beforeEach(() => {
    localStorage.clear();
    exportFake = fakeExport();
    TestBed.configureTestingModule({
      imports: [TripDetailComponent],
      providers: [
        provideRouter([]),
        provideItalianDates(),
        TripActionsService,
        TripExportService,
        ...exportFake.providers,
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
    fixture = TestBed.createComponent(TripDetailComponent);
    fixture.componentRef.setInput('id', trip.id);
    await settle();
    return el();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const text = (node: Element | null | undefined) =>
    node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  /** Card prices in display order. */
  const cardPrices = () =>
    [...el().querySelectorAll('app-entry-card .price-value')].map((p) => text(p));

  /** Entry ids of the shown cards, in order (each test entry has a distinct price). */
  const cardIds = () =>
    cardPrices().map((price) => ENTRIES.find((e) => price === `${e.totalPrice},00 €`)?.id);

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

  /** Text of the checked button of a toggle group. */
  const selectedToggle = (control: string) =>
    text(el().querySelector(`[data-control="${control}"] .mat-button-toggle-checked`));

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

  describe('export menu', () => {
    async function openExportMenu(): Promise<void> {
      el().querySelector<HTMLButtonElement>('button[data-action="export"]')!.click();
      await settle();
    }
    const item = (format: string) =>
      document.querySelector<HTMLButtonElement>(`.mat-mdc-menu-panel [data-format="${format}"]`)!;
    const hint = (format: string) => text(item(format).querySelector('.menu-hint')) || null;

    async function choose(format: string): Promise<void> {
      item(format).click();
      await settle();
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
    }

    it('offers PDF, Word and the complete trip as JSON, without hints when nothing is filtered', async () => {
      await render();
      await openExportMenu();
      expect(text(item('pdf'))).toContain(EXPORT_LABELS.pdf);
      expect(text(item('docx'))).toContain(EXPORT_LABELS.docx);
      expect(text(item('json'))).toContain(EXPORT_LABELS.jsonTrip);
      expect(hint('pdf')).toBeNull();
      expect(item('pdf').disabled).toBe(false);
    });

    it('PDF and Word include only the filtered destinations, grouped as on the page', async () => {
      await render();
      await toggle('grouping', ENTRY_BROWSE_LABELS.groupMonth);
      await search('praga');
      await openExportMenu();
      expect(hint('pdf')).toBe(filteredExportHint(2));
      expect(hint('docx')).toBe(filteredExportHint(2));

      await choose('pdf');
      const [doc] = exportFake.documents;
      expect(doc.filters).toBe('Filtri applicati: ricerca «praga»');
      expect(doc.trips[0].counters).toEqual({ destinations: 1, options: 2, stopovers: 0 });
      expect(doc.trips[0].groups.map((g) => g.heading)).toEqual([
        'febbraio 2027 · 1 destinazione · 2 opzioni',
      ]);
      expect(exportFake.delivered[0].name).toMatch(/^travel-organizer_primavera_.*.pdf$/);
    });

    it('JSON stays complete while filters are active', async () => {
      await render();
      await search('praga');
      await setRange('from', '01/02/2027');
      await openExportMenu();
      expect(hint('json')).toBeNull();

      await choose('json');
      const backup = JSON.parse(await deliveredText(exportFake.delivered[0]));
      expect(backup.trips).toHaveLength(1);
      expect(backup.trips[0].entries.map((e: TripEntry) => e.id)).toEqual(ENTRIES.map((e) => e.id));
      expect(exportFake.documents).toEqual([]);
    });

    it('disables PDF and Word, with a hint, when the filters leave nothing to export', async () => {
      await render();
      await search('tokyo');
      await openExportMenu();
      expect(item('pdf').disabled).toBe(true);
      expect(item('docx').disabled).toBe(true);
      expect(hint('pdf')).toBe(EXPORT_LABELS.noDestinations);
      expect(item('json').disabled).toBe(false);
    });
  });

  describe('cards', () => {
    it('shows only cards, chronologically and cheapest first on the same day', async () => {
      await render();
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
      expect(el().querySelector('table')).toBeNull();
      expect(el().querySelector('[data-control="view"]')).toBeNull();
      expect(cardPrices()).toEqual(['120,00 €', '300,00 €', '180,00 €', '250,00 €']);
      expect(cardIds()).toEqual(['prague-cheap', 'prague', 'zurich', 'london']);
    });
  });

  describe('stored preferences', () => {
    it('starts from the stored grouping', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'month');
      await render();
      expect(headings()).toHaveLength(2);
    });

    it('ignores values of older versions ("table" view, "day" grouping) and unknown ones', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}trip-detail.view`, 'table');
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'day');
      await render();
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
      expect(headings()).toEqual([]);
      expect(selectedToggle('grouping')).toBe(ENTRY_BROWSE_LABELS.groupNone);

      fixture.destroy();
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'week');
      await render();
      expect(headings()).toEqual([]);
    });

    it('never throws when storage is unavailable', async () => {
      const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('SecurityError');
      });
      const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });
      try {
        await render();
        expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
        await toggle('grouping', ENTRY_BROWSE_LABELS.groupYear);
        expect(headings()).toEqual(['2027 · 3 destinazioni · 4 opzioni']);
      } finally {
        getItem.mockRestore();
        setItem.mockRestore();
      }
    });
  });

  describe('grouping', () => {
    it('offers Nessuno / Per mese / Per anno', async () => {
      await render();
      expect(
        [...el().querySelectorAll('[data-control="grouping"] button')].map((b) => text(b)),
      ).toEqual([
        ENTRY_BROWSE_LABELS.groupNone,
        ENTRY_BROWSE_LABELS.groupMonth,
        ENTRY_BROWSE_LABELS.groupYear,
      ]);
      expect(selectedToggle('grouping')).toBe(ENTRY_BROWSE_LABELS.groupNone);
    });

    it('groups by month with headings and counts', async () => {
      await render();
      await toggle('grouping', ENTRY_BROWSE_LABELS.groupMonth);

      expect(headings()).toEqual([
        'febbraio 2027 · 2 destinazioni · 3 opzioni',
        'marzo 2027 · 1 destinazione · 1 opzione',
      ]);
      const firstGroup = el().querySelector('section.group')!;
      expect(firstGroup.getAttribute('aria-labelledby')).toBe('group-2027-02');
      expect(firstGroup.querySelectorAll('app-entry-card')).toHaveLength(3);
      expect(localStorage.getItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`)).toBe('month');
    });

    it('groups by year, chronologically; "Nessuno" removes the headings', async () => {
      const nextYear = entry('next-year', '2028-01-10', { totalPrice: 90 });
      await render({ ...TRIP, entries: [nextYear, ...ENTRIES] });
      await toggle('grouping', ENTRY_BROWSE_LABELS.groupYear);

      expect(headings()).toEqual([
        '2027 · 3 destinazioni · 4 opzioni',
        '2028 · 1 destinazione · 1 opzione',
      ]);
      const groups = [...el().querySelectorAll('section.group')];
      expect(groups.map((g) => g.getAttribute('aria-labelledby'))).toEqual([
        'group-2027',
        'group-2028',
      ]);
      expect(cardPrices()).toEqual(['120,00 €', '300,00 €', '180,00 €', '250,00 €', '90,00 €']);
      expect(localStorage.getItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`)).toBe('year');

      await toggle('grouping', ENTRY_BROWSE_LABELS.groupNone);
      expect(headings()).toEqual([]);
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(5);
    });
  });

  describe('filters', () => {
    it('shows no count without filters', async () => {
      await render();
      expect(countText()).toBe('');
    });

    it('searches destinations (accent-insensitive) and shows "N di M opzioni"', async () => {
      await render();
      await search('PRÀGA');
      expect(cardIds()).toEqual(['prague-cheap', 'prague']);
      expect(countText()).toBe('2 di 4 opzioni');

      await clickButton(ENTRY_BROWSE_LABELS.clearSearch);
      expect(cardIds()).toHaveLength(4);
      expect(countText()).toBe('');
    });

    it('combines search AND date range, then groups by month', async () => {
      await render();
      await toggle('grouping', ENTRY_BROWSE_LABELS.groupMonth);

      await search('praga zurigo londra');
      expect(cardIds()).toHaveLength(4);

      await setRange('from', '13/02/2027');
      expect(cardIds()).toEqual(['zurich', 'london']);
      expect(headings()).toEqual([
        'febbraio 2027 · 1 destinazione · 1 opzione',
        'marzo 2027 · 1 destinazione · 1 opzione',
      ]);

      await setRange('to', '28/02/2027');
      expect(cardIds()).toEqual(['zurich']);
      expect(countText()).toBe('1 di 4 opzioni');

      await clickButton(ENTRY_BROWSE_LABELS.resetRangeLabel);
      expect(cardIds()).toHaveLength(4);
      expect(countText()).toBe('4 di 4 opzioni'); // the search is still active
    });

    it('keeps search and range working when grouped by year', async () => {
      await render();
      await toggle('grouping', ENTRY_BROWSE_LABELS.groupYear);
      await search('praga');
      expect(headings()).toEqual(['2027 · 1 destinazione · 2 opzioni']);
      await setRange('from', '13/02/2027');
      expect(el().querySelector('.no-results')).not.toBeNull();
      expect(headings()).toEqual([]);
      expect(countText()).toBe('0 di 4 opzioni');
    });

    it('includes both range bounds', async () => {
      await render();
      await setRange('from', '12/02/2027');
      await setRange('to', '20/02/2027');
      expect(cardIds()).toEqual(['prague-cheap', 'prague', 'zurich']);
    });

    it('shows "Nessuna opzione trovata" and resets search and range', async () => {
      await render();
      await search('castello');
      await setRange('from', '01/03/2027');

      expect(text(el().querySelector('.no-results .message'))).toBe(ENTRY_BROWSE_LABELS.noResults);
      expect(countText()).toBe('0 di 4 opzioni');

      await clickButton(ENTRY_BROWSE_LABELS.resetFilters);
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
      // Only the grouping and the sort are stored; the former view key is never written.
      expect(Object.keys(localStorage).sort()).toEqual(
        [`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, `${STORAGE_PREFIX}${ENTRY_SORT_KEY}`].sort(),
      );
    });

    it('labels the search, range and toggle controls', async () => {
      await render();
      expect(el().querySelector('.browse')!.getAttribute('aria-label')).toBe(
        ENTRY_BROWSE_LABELS.controls,
      );
      const labels = [...el().querySelectorAll('.browse mat-label')].map(text);
      expect(labels).toEqual([
        ENTRY_BROWSE_LABELS.search,
        ENTRY_BROWSE_LABELS.from,
        'Al',
        ENTRY_BROWSE_LABELS.sort,
      ]);
      expect(
        [...el().querySelectorAll('mat-button-toggle-group')].map((g) =>
          g.getAttribute('aria-label'),
        ),
      ).toEqual([ENTRY_BROWSE_LABELS.grouping, PRICE_MODE_LABELS.toggle]);
    });
  });

  describe('accessibility', () => {
    it('keeps a valid heading outline: h2 section, h3 groups, h4 legs inside groups', async () => {
      await render();
      const levels = () =>
        [...el().querySelectorAll('h2, h3, h4')].map((h) => `${h.tagName} ${text(h)}`);

      expect(levels()).toEqual(['H2 Destinazioni', 'H3 Andata', 'H3 Ritorno']);

      await toggle('grouping', ENTRY_BROWSE_LABELS.groupMonth);
      expect(levels()).toEqual([
        'H2 Destinazioni',
        'H3 febbraio 2027 · 2 destinazioni · 3 opzioni',
        'H4 Andata',
        'H4 Ritorno',
        'H3 marzo 2027 · 1 destinazione · 1 opzione',
      ]);

      await toggle('grouping', ENTRY_BROWSE_LABELS.groupYear);
      expect(levels()).toEqual([
        'H2 Destinazioni',
        'H3 2027 · 3 destinazioni · 4 opzioni',
        'H4 Andata',
        'H4 Ritorno',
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
        COMMON_LABELS.invalidDate,
      ]);
      // An invalid bound does not filter.
      expect(el().querySelectorAll('app-entry-card')).toHaveLength(4);
    });
  });

  describe('trip summary in the header', () => {
    const summary = () => text(el().querySelector('.trip-header .summary'));
    const stopsLeg = (...codes: ('ZRH' | 'FCO')[]) => ({
      ...testLeg('07:00', '15:00'),
      direct: false,
      stopovers: codes.map((code) => ({
        airport: TEST_AIRPORTS[code],
        arrivalTime: '10:00',
        departureTime: '11:00',
      })),
    });

    it('shows "N destinazioni · M opzioni" without stopovers when every leg is direct', async () => {
      await render();
      // London, Prague (one-way and round trip: 2 options), Zurich.
      expect(summary()).toBe('3 destinazioni · 4 opzioni');
    });

    it('counts destinations and options among the VISIBLE (filtered) destinations', async () => {
      await render();
      await search('praga');
      expect(summary()).toBe('1 destinazione · 2 opzioni');
      await search('nessuna');
      expect(summary()).toBe('0 destinazioni · 0 opzioni');
    });

    describe('stopovers follow the same filtered entries', () => {
      // london: 1 stopover (ZRH); prague (12/02): 2 stopovers (FCO, ZRH); the others none.
      const withStops: Trip = {
        ...TRIP,
        entries: [
          { ...ENTRIES[0], outbound: stopsLeg('ZRH') },
          {
            ...ENTRIES[2],
            outbound: stopsLeg('FCO'),
            inbound: { ...stopsLeg('ZRH'), departureTime: '16:00', arrivalTime: '23:00' },
          },
          ENTRIES[1],
          ENTRIES[3],
        ],
      };

      it('counts every stopover of the trip without filters (as before), whatever the grouping', async () => {
        await render(withStops);
        expect(summary()).toBe('3 destinazioni · 4 opzioni · 3 scali');
        await toggle('grouping', ENTRY_BROWSE_LABELS.groupYear);
        expect(summary()).toBe('3 destinazioni · 4 opzioni · 3 scali');
      });

      it('leaves out the stopovers of entries hidden by the date range', async () => {
        await render(withStops);
        await setRange('from', '13/02/2027'); // hides both Prague entries (12/02)
        expect(summary()).toBe('2 destinazioni · 2 opzioni · 1 scalo');
      });

      it('leaves out the stopovers of entries hidden by the search, and restores them', async () => {
        await render(withStops);
        await search('londra');
        expect(summary()).toBe('1 destinazione · 1 opzione · 1 scalo');

        await search('praga');
        expect(summary()).toBe('1 destinazione · 2 opzioni · 2 scali');
        // Nothing visible: no stopover part at all.
        await search('nessuna');
        expect(summary()).toBe('0 destinazioni · 0 opzioni');

        await search('');
        expect(summary()).toBe('3 destinazioni · 4 opzioni · 3 scali');
      });
    });

    it('uses the singular "1 scalo"', async () => {
      await render({ ...TRIP, entries: [{ ...ENTRIES[1], outbound: stopsLeg('ZRH') }] });
      expect(summary()).toBe('1 destinazione · 1 opzione · 1 scalo');
    });
  });

  describe('sorting', () => {
    async function chooseSort(label: string): Promise<void> {
      el().querySelector<HTMLElement>('[data-control="sort"] .mat-mdc-select-trigger')!.click();
      await settle();
      const option = [...document.querySelectorAll<HTMLElement>('mat-option')].find(
        (o) => text(o) === label,
      );
      if (!option) {
        throw new Error(`Sort option "${label}" not found`);
      }
      option.click();
      await settle();
    }
    const sortText = () => text(el().querySelector('[data-control="sort"] .mat-mdc-select-value'));

    it('sorts by departure date by default', async () => {
      await render();
      expect(sortText()).toBe(ENTRY_BROWSE_LABELS.sortDate);
      expect(cardIds()).toEqual(['prague-cheap', 'prague', 'zurich', 'london']);
    });

    it('sorts by price per adult, inside each section, and remembers the choice', async () => {
      await render();
      await chooseSort(ENTRY_BROWSE_LABELS.sortPrice);
      expect(cardIds()).toEqual(['prague-cheap', 'zurich', 'london', 'prague']);
      expect(localStorage.getItem(`${STORAGE_PREFIX}${ENTRY_SORT_KEY}`)).toBe('price');

      await toggle('grouping', ENTRY_BROWSE_LABELS.groupMonth);
      // February by price, then March: sections stay chronological.
      expect(cardIds()).toEqual(['prague-cheap', 'zurich', 'prague', 'london']);
    });

    it('starts from the stored sort, falling back to the date for an invalid value', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_SORT_KEY}`, 'price');
      await render();
      expect(sortText()).toBe(ENTRY_BROWSE_LABELS.sortPrice);
      fixture.destroy();

      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_SORT_KEY}`, 'cheapest-first');
      await render();
      expect(sortText()).toBe(ENTRY_BROWSE_LABELS.sortDate);
    });
  });

  describe('route groups', () => {
    const { BRI } = TEST_AIRPORTS;
    const { SOF, OTP } = ROUTE_TEST_AIRPORTS;
    const ROUTES: Trip = {
      ...TRIP,
      id: 'routes',
      entries: [
        testRouteEntry('otp-1', BRI, OTP, '2026-12-05', 310),
        testRouteEntry('otp-2', BRI, OTP, '2026-12-12', 210),
        testRouteEntry('otp-3', BRI, OTP, '2026-12-19', 410),
        testRouteEntry('otp-jan', BRI, OTP, '2027-01-09', 220),
        testRouteEntry('sof', BRI, SOF, '2026-12-08', 160),
      ],
    };

    const carousels = () => [...el().querySelectorAll<HTMLElement>('app-carousel')];
    /** Entry id of the shown slide of a carousel, read from the card price. */
    const shownId = (carousel: HTMLElement) => {
      const price = text(carousel.querySelector('.slide:not([inert]) .price-value'));
      return store()
        .trips()[0]
        .entries.find((e) => price === `${e.totalPrice},00 €`)?.id;
    };
    const store = () => TestBed.inject(TripStore);

    it('shows one carousel per route group, never across months, single entries as cards', async () => {
      await render(ROUTES);
      expect(carousels()).toHaveLength(1);
      const [carousel] = carousels();
      expect(carousel.querySelectorAll('.slide')).toHaveLength(3);
      expect(carousel.querySelector('section')!.getAttribute('aria-label')).toBe(
        routeCarouselLabel('Bari → Bucarest · Solo andata · dicembre 2026', 3),
      );
      // otp-jan (January) and sof stay plain cards, outside any carousel.
      expect(el().querySelectorAll('.entries > app-entry-card')).toHaveLength(2);
    });

    it('counts the summary as routes and options ("2 destinazioni · 5 opzioni")', async () => {
      await render(ROUTES);
      expect(text(el().querySelector('.trip-header .summary'))).toBe('2 destinazioni · 5 opzioni');
    });

    it('keeps the cards and their own edit / delete actions inside the carousel', async () => {
      await render(ROUTES);
      const slides = carousels()[0].querySelectorAll('.slide');
      for (const slide of slides) {
        expect(slide.querySelector('app-entry-card button[aria-label^="Modifica"]')).not.toBeNull();
        expect(slide.querySelector('app-entry-card button[aria-label^="Elimina"]')).not.toBeNull();
      }
    });

    it('orders the slides by the chosen sort and navigates with the pager', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_SORT_KEY}`, 'price');
      await render(ROUTES);
      const [carousel] = carousels();
      expect(shownId(carousel)).toBe('otp-2');
      carousel.querySelector<HTMLButtonElement>('button[data-action="next"]')!.click();
      await settle();
      expect(shownId(carousel)).toBe('otp-1');
      expect(
        carousel.querySelector('button.page[aria-current="true"]')?.getAttribute('aria-label'),
      ).toBe(optionLabel(1, 3));
      expect(carousel.querySelector('[aria-label="' + CAROUSEL_LABELS.pager + '"]')).not.toBeNull();
    });

    it('shows the destination just added to a route group', async () => {
      await render(ROUTES);
      vi.spyOn(TestBed.inject(TripActionsService), 'addEntry').mockImplementation((trip) =>
        store().addEntry(trip.id, {
          ...testRouteEntry('x', BRI, OTP, '2026-12-25', 510),
          id: undefined,
        } as never),
      );
      el().querySelector<HTMLButtonElement>('.entries-toolbar button')!.click();
      await settle();
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
      const [carousel] = carousels();
      expect(carousel.querySelectorAll('.slide')).toHaveLength(4);
      expect(text(carousel.querySelector('.slide:not([inert]) .price-value'))).toBe('510,00 €');
    });

    it('shows the edited destination, even when the edit moved it in the group', async () => {
      await render(ROUTES);
      const actions = TestBed.inject(TripActionsService);
      vi.spyOn(actions, 'editEntry').mockImplementation((trip, entry) =>
        store().updateEntry(trip.id, entry.id, { ...entry, departureDate: '2026-12-30' }),
      );
      const [carousel] = carousels();
      // otp-1 is shown first (date sort); after the edit it becomes the last option.
      carousel
        .querySelector<HTMLButtonElement>('.slide:not([inert]) button[aria-label^="Modifica"]')!
        .click();
      await settle();
      await settle();
      expect(shownId(carousels()[0])).toBe('otp-1');
      expect(
        carousels()[0].querySelector('button.page[aria-current="true"]')?.textContent?.trim(),
      ).toBe('3');
    });

    it('shows the neighbour after deleting the shown destination', async () => {
      await render(ROUTES);
      vi.spyOn(TestBed.inject(TripActionsService), 'removeEntry').mockImplementation(
        (trip, entry) => store().removeEntry(trip.id, entry.id),
      );
      const [carousel] = carousels();
      carousel.querySelector<HTMLButtonElement>('button.page:nth-child(2)')!.click();
      await settle();
      expect(shownId(carousel)).toBe('otp-2');

      carousel
        .querySelector<HTMLButtonElement>('.slide:not([inert]) button[aria-label^="Elimina"]')!
        .click();
      await settle();
      expect(shownId(carousels()[0])).toBe('otp-3');
      expect(carousels()[0].querySelectorAll('.slide')).toHaveLength(2);
    });

    it('passes the sort to the PDF and Word exports', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_SORT_KEY}`, 'price');
      await render(ROUTES);
      el().querySelector<HTMLButtonElement>('button[data-action="export"]')!.click();
      await settle();
      document.querySelector<HTMLButtonElement>('.mat-mdc-menu-panel [data-format="pdf"]')!.click();
      await settle();
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
      const [doc] = exportFake.documents;
      const items = doc.trips[0].groups[0].items;
      // Cheapest first: Sofia (160), then the December group placed by its cheapest (210).
      expect(items.map((item) => item.kind)).toEqual(['destination', 'route', 'destination']);
      const route = items[1];
      if (route.kind === 'route') {
        expect(route.route.options.map((o) => o.label)).toEqual([
          optionLabel(0, 3),
          optionLabel(1, 3),
          optionLabel(2, 3),
        ]);
        expect(route.route.options.map((o) => o.destination.totalPrice.slice(0, 6))).toEqual([
          '210,00',
          '310,00',
          '410,00',
        ]);
      }
    });
  });

  it('keeps the "no destinations yet" message, without browse controls, for an empty trip', async () => {
    await render({ ...TRIP, entries: [] });
    expect(el().querySelector('.browse')).toBeNull();
    expect(text(el().querySelector('.message'))).toBe(DESTINATION_LABELS.empty);
  });

  it('invites to add the first destination from the empty state', async () => {
    await render({ ...TRIP, entries: [] });
    const addEntry = vi
      .spyOn(TestBed.inject(TripActionsService), 'addEntry')
      .mockResolvedValue(undefined);
    const cta = el().querySelector<HTMLButtonElement>('.empty-state [data-action="add-first"]')!;

    expect(text(cta)).toContain(DESTINATION_LABELS.addFirst);
    cta.click();
    expect(addEntry).toHaveBeenCalledWith(expect.objectContaining({ id: TRIP.id }));
  });
});
