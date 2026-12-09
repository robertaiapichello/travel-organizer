import { ROUTE_TEST_AIRPORTS, TEST_AIRPORTS } from '../airports/test-airports.fixture';
import { airportLabel } from '../airports/airport-format.util';
import { type EntrySort, NO_ENTRY_FILTERS } from '../models/entry-filters.util';
import { testEntryDraft, testLeg, testRouteEntry } from '../models/test-entries.fixture';
import type { FlightLeg, Trip, TripEntry } from '../models/trip.model';
import {
  BAGGAGE_LABELS,
  CONNECTION_LABELS,
  EXPORT_DOCUMENT_LABELS,
  FLIGHT_LABELS,
  JOURNEY_LABELS,
  routeGroupTitle,
  TRIP_STATUS_LABELS,
} from '../../shared/labels.constants';
import type {
  ExportDestination,
  ExportDocument,
  ExportGroup,
  ExportRequest,
} from './export-document.model';
import {
  buildExportDocument,
  entryFiltersSummary,
  exportedEntries,
  tripListFiltersSummary,
} from './export-document.util';

/** Intl puts a no-break space between amount and "€": compare with plain spaces. */
const plain = (text: string | null | undefined) => text?.replace(/\u00a0/g, ' ') ?? text;

const CLOCK = { now: new Date('2026-12-09T11:39:00Z'), timeZone: 'Europe/Rome' };

function entry(id: string, overrides: Partial<TripEntry> = {}): TripEntry {
  return { ...testEntryDraft(), id, ...overrides };
}

function trip(overrides: Partial<Trip> = {}): Trip {
  return {
    id: 't1',
    name: 'Praga in primavera',
    status: 'organized',
    adults: 2,
    entries: [entry('e1')],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** BRI -> PRG via Zurich: 07:00, ZRH 08:40-10:00, PRG 11:10 (all Central European Time). */
const VIA_ZURICH: FlightLeg = {
  direct: false,
  departureTime: '07:00',
  arrivalTime: '11:10',
  stopovers: [{ airport: TEST_AIRPORTS.ZRH, arrivalTime: '08:40', departureTime: '10:00' }],
};

function tripPage(
  t: Trip,
  filters = NO_ENTRY_FILTERS,
  grouping: 'none' | 'month' | 'year' = 'none',
  sort: EntrySort = 'date',
) {
  return buildExportDocument({ scope: 'trip', trip: t, filters, grouping, sort }, CLOCK)!;
}

/** Every destination of a group, route group options included, in document order. */
const destinations = (group: ExportGroup): ExportDestination[] =>
  group.items.flatMap((item) =>
    item.kind === 'destination'
      ? [item.destination]
      : item.route.options.map((option) => option.destination),
  );

const firstDestination = (doc: ExportDocument) => destinations(doc.trips[0].groups[0])[0];

describe('buildExportDocument', () => {
  describe('document header', () => {
    it('has the trip name as title, the generation date and the file slug', () => {
      const doc = tripPage(trip());
      expect(doc.title).toBe('Praga in primavera');
      expect(doc.generatedAt).toBe('Generato il 9 dicembre 2026 alle 12:39');
      expect(doc.generatedOn).toBe('2026-12-09');
      expect(doc.fileSlug).toBe('praga-in-primavera');
      expect(doc.filters).toBeNull();
    });

    it('dates the document in the given zone, also across midnight', () => {
      const doc = buildExportDocument(
        {
          scope: 'trip',
          trip: trip(),
          filters: NO_ENTRY_FILTERS,
          grouping: 'none',
          sort: 'date',
        },
        { now: new Date('2026-12-31T23:30:00Z'), timeZone: 'Europe/Rome' },
      )!;
      expect(doc.generatedOn).toBe('2027-01-01');
      expect(doc.generatedAt).toBe('Generato il 1 gennaio 2027 alle 00:30');
    });

    it('describes the trip: status, adults, notes, counters', () => {
      const t = trip({ notes: '  Prenotare il museo  ', adults: 3 });
      const exported = tripPage(t).trips[0];
      expect(exported.name).toBe('Praga in primavera');
      expect(exported.status).toBe(TRIP_STATUS_LABELS.organized);
      expect(exported.adults).toBe('3 adulti');
      expect(exported.notes).toBe('Prenotare il museo');
      expect(exported.counters).toEqual({ destinations: 1, options: 1, stopovers: 0 });
      expect(exported.summary).toBe('1 destinazione · 1 opzione');
    });
  });

  describe('destinations', () => {
    it('describes a round trip with direct legs', () => {
      const d = firstDestination(tripPage(trip()));
      expect(d.title).toBe('Bari → Praga');
      expect(d.route).toBe(
        `${airportLabel(TEST_AIRPORTS.BRI)} → ${airportLabel(TEST_AIRPORTS.PRG)}`,
      );
      expect(d.origin).toEqual({
        iata: 'BRI',
        city: 'Bari',
        country: 'Italia',
        label: airportLabel(TEST_AIRPORTS.BRI),
      });
      expect(d.destination.iata).toBe('PRG');
      expect(d.journey).toBe(JOURNEY_LABELS.roundTrip);
      expect(d.departureDate).toBe('10 maggio 2026');
      expect(d.returnDate).toBe('17 maggio 2026');
      expect(d.legs.map((leg) => leg.title)).toEqual([
        FLIGHT_LABELS.outbound,
        FLIGHT_LABELS.inbound,
      ]);

      const [outbound, inbound] = d.legs;
      expect(outbound).toEqual({
        title: FLIGHT_LABELS.outbound,
        date: '10 maggio 2026',
        route: 'BRI → PRG',
        connection: CONNECTION_LABELS.direct,
        departureTime: '07:00',
        arrivalTime: '08:40',
        dayOffset: '',
        times: '07:00 → 08:40',
        duration: '1h 40min',
        stopovers: [],
      });
      expect(inbound.route).toBe('PRG → BRI');
      expect(inbound.date).toBe('17 maggio 2026');
    });

    it('describes a one-way destination with a single leg', () => {
      const t = trip({ entries: [entry('e1', { returnDate: undefined, inbound: undefined })] });
      const d = firstDestination(tripPage(t));
      expect(d.journey).toBe(JOURNEY_LABELS.oneWay);
      expect(d.returnDate).toBeNull();
      expect(d.legs).toHaveLength(1);
    });

    it('lists every stopover with its times and layover', () => {
      const t = trip({ entries: [entry('e1', { outbound: VIA_ZURICH })] });
      const leg = firstDestination(tripPage(t)).legs[0];
      expect(leg.connection).toBe('1 scalo');
      expect(leg.duration).toBe('4h 10min');
      expect(leg.stopovers).toEqual([
        {
          airport: airportLabel(TEST_AIRPORTS.ZRH),
          arrivalTime: '08:40',
          departureTime: '10:00',
          layover: '1h 20min',
        },
      ]);
    });

    it('says when the stopovers of a leg are not known', () => {
      const unknown: FlightLeg = { ...testLeg('07:00', '12:00'), direct: false };
      const t = trip({ entries: [entry('e1', { outbound: unknown })] });
      expect(firstDestination(tripPage(t)).legs[0].connection).toBe(
        EXPORT_DOCUMENT_LABELS.unknownStopovers,
      );
    });

    it('marks an overnight arrival with "+1" and computes the duration across zones', () => {
      const t = trip({
        entries: [
          entry('e1', {
            origin: TEST_AIRPORTS.FCO,
            destination: TEST_AIRPORTS.BKK,
            returnDate: undefined,
            inbound: undefined,
            outbound: testLeg('22:00', '16:00'),
          }),
        ],
      });
      const leg = firstDestination(tripPage(t)).legs[0];
      expect(leg.dayOffset).toBe('+1');
      expect(leg.times).toBe('22:00 → 16:00 +1');
      // 22:00 CEST (20:00 UTC) -> 16:00 ICT (09:00 UTC) the next day.
      expect(leg.duration).toBe('13h');
    });

    it('formats baggage and prices (total and per adult, rounded to the cent)', () => {
      const t = trip({
        adults: 3,
        entries: [entry('e1', { totalPrice: 100, baggage: 'both' })],
      });
      const d = firstDestination(tripPage(t));
      expect(d.baggage).toBe(BAGGAGE_LABELS.both);
      expect(plain(d.totalPrice)).toBe('100,00 €');
      expect(plain(d.pricePerAdult)).toBe('33,33 €');
    });

    it('formats prices with decimals and thousands', () => {
      const t = trip({ adults: 2, entries: [entry('e1', { totalPrice: 1234.5 })] });
      const d = firstDestination(tripPage(t));
      expect(plain(d.totalPrice)).toBe('1.234,50 €');
      expect(plain(d.pricePerAdult)).toBe('617,25 €');
    });

    it('leaves empty optional fields null (notes, link, trip notes)', () => {
      const t = trip({ notes: '   ', entries: [entry('e1', { notes: '', link: undefined })] });
      const doc = tripPage(t);
      expect(doc.trips[0].notes).toBeNull();
      expect(firstDestination(doc).notes).toBeNull();
      expect(firstDestination(doc).link).toBeNull();
    });

    it('keeps notes and link when set', () => {
      const t = trip({
        entries: [entry('e1', { notes: 'Volo low cost', link: 'https://example.com/volo' })],
      });
      expect(firstDestination(tripPage(t)).notes).toBe('Volo low cost');
      expect(firstDestination(tripPage(t)).link).toBe('https://example.com/volo');
    });
  });

  describe('grouping and order', () => {
    const entries = [
      entry('may-expensive', { departureDate: '2026-05-10', totalPrice: 500 }),
      entry('june', { departureDate: '2026-06-01', returnDate: '2026-06-05' }),
      entry('may-cheap', { departureDate: '2026-05-10', totalPrice: 100 }),
      entry('next-year', { departureDate: '2027-01-15', returnDate: '2027-01-20' }),
    ];
    const t = trip({ entries });
    const prices = (doc: ExportDocument) =>
      doc.trips[0].groups.map((g) => destinations(g).map((d) => plain(d.totalPrice)));

    it('without grouping: one group without heading, by date then price', () => {
      const doc = tripPage(t, NO_ENTRY_FILTERS, 'none');
      expect(doc.trips[0].groups.map((g) => g.heading)).toEqual([null]);
      expect(destinations(doc.trips[0].groups[0]).map((d) => d.departureDate)).toEqual([
        '10 maggio 2026',
        '10 maggio 2026',
        '1 giugno 2026',
        '15 gennaio 2027',
      ]);
      expect(prices(doc)[0].slice(0, 2)).toEqual(['100,00 €', '500,00 €']);
    });

    it('by month: one heading per month, chronologically', () => {
      const doc = tripPage(t, NO_ENTRY_FILTERS, 'month');
      expect(doc.trips[0].groups.map((g) => g.heading)).toEqual([
        'maggio 2026 · 1 destinazione · 2 opzioni',
        'giugno 2026 · 1 destinazione · 1 opzione',
        'gennaio 2027 · 1 destinazione · 1 opzione',
      ]);
      expect(prices(doc)[0]).toEqual(['100,00 €', '500,00 €']);
    });

    it('by year: one heading per year', () => {
      const doc = tripPage(t, NO_ENTRY_FILTERS, 'year');
      expect(doc.trips[0].groups.map((g) => g.heading)).toEqual([
        '2026 · 1 destinazione · 3 opzioni',
        '2027 · 1 destinazione · 1 opzione',
      ]);
    });
  });

  describe('trip page filters', () => {
    const entries = [
      entry('praga-feb', { departureDate: '2027-02-10', returnDate: '2027-02-12' }),
      entry('praga-mar', { departureDate: '2027-03-10', returnDate: '2027-03-12' }),
      entry('londra-feb', {
        destination: TEST_AIRPORTS.LHR,
        departureDate: '2027-02-20',
        returnDate: '2027-02-22',
        outbound: VIA_ZURICH,
        inbound: { ...VIA_ZURICH, departureTime: '07:00' },
      }),
    ];
    const t = trip({ entries });

    it('exports only the destinations matching search AND date range', () => {
      const filters = { query: 'praga', from: '2027-02-01', to: '2027-02-28' };
      expect(exportedEntries(t, filters).map((e) => e.id)).toEqual(['praga-feb']);
      const doc = tripPage(t, filters);
      expect(destinations(doc.trips[0].groups[0]).map((d) => d.departureDate)).toEqual([
        '10 febbraio 2027',
      ]);
    });

    it('computes the counters on the exported destinations only', () => {
      const all = tripPage(t).trips[0];
      expect(all.counters).toEqual({ destinations: 2, options: 3, stopovers: 2 });
      expect(all.summary).toBe('2 destinazioni · 3 opzioni · 2 scali');

      const london = tripPage(t, { query: 'londra', from: null, to: null }).trips[0];
      expect(london.counters).toEqual({ destinations: 1, options: 1, stopovers: 2 });
      expect(london.summary).toBe('1 destinazione · 1 opzione · 2 scali');

      const prague = tripPage(t, { query: 'praga', from: null, to: null }).trips[0];
      expect(prague.counters).toEqual({ destinations: 1, options: 2, stopovers: 0 });
      expect(prague.summary).toBe('1 destinazione · 2 opzioni');
    });

    it('opens with the applied filters', () => {
      const doc = tripPage(t, { query: '  praga ', from: '2027-02-01', to: '2027-02-28' });
      expect(doc.filters).toBe('Filtri applicati: ricerca «praga»; dal 01/02/2027 al 28/02/2027');
    });

    it('returns null when the filters leave nothing to export', () => {
      const request: ExportRequest = {
        scope: 'trip',
        trip: t,
        filters: { query: 'tokyo', from: null, to: null },
        grouping: 'none',
        sort: 'date',
      };
      expect(buildExportDocument(request, CLOCK)).toBeNull();
      expect(buildExportDocument({ ...request, trip: trip({ entries: [] }) }, CLOCK)).toBeNull();
      expect(
        buildExportDocument(
          { ...request, filters: { query: '', from: '2030-01-01', to: null } },
          CLOCK,
        ),
      ).toBeNull();
    });
  });

  describe('several trips (trip list)', () => {
    const lisbon = trip({ id: 'a', name: 'Lisbona', entries: [entry('a1'), entry('a2')] });
    const prague = trip({
      id: 'b',
      name: 'Praga',
      adults: 1,
      entries: [entry('b1', { outbound: VIA_ZURICH })],
    });
    const empty = trip({ id: 'c', name: 'Atene', entries: [] });

    function listExport(trips: Trip[], query = '', status: 'all' | 'organized' = 'all') {
      return buildExportDocument(
        { scope: 'trips', trips, filters: { query, status }, grouping: 'month', sort: 'date' },
        CLOCK,
      );
    }

    it('puts every trip, with all its destinations, in one document', () => {
      const doc = listExport([lisbon, prague, empty])!;
      expect(doc.title).toBe(EXPORT_DOCUMENT_LABELS.severalTripsTitle);
      expect(doc.fileSlug).toBe('viaggi');
      expect(doc.trips.map((t) => t.name)).toEqual(['Lisbona', 'Praga', 'Atene']);
      expect(doc.trips.map((t) => t.counters)).toEqual([
        { destinations: 1, options: 2, stopovers: 0 },
        { destinations: 1, options: 1, stopovers: 1 },
        { destinations: 0, options: 0, stopovers: 0 },
      ]);
      expect(doc.trips[0].groups.map((g) => g.heading)).toEqual([
        'maggio 2026 · 1 destinazione · 2 opzioni',
      ]);
      expect(doc.trips[2].groups).toEqual([]);
      // Per adult uses each trip's own adults.
      expect(plain(destinations(doc.trips[1].groups[0])[0].pricePerAdult)).toBe('300,00 €');
    });

    it('uses the trip name for a single selected trip', () => {
      const doc = listExport([prague])!;
      expect(doc.title).toBe('Praga');
      expect(doc.fileSlug).toBe('praga');
    });

    it('reports the list filters that limited the selection', () => {
      expect(listExport([lisbon], 'estate', 'organized')!.filters).toBe(
        'Filtri applicati: ricerca «estate»; stato: Organizzato',
      );
      expect(listExport([lisbon])!.filters).toBeNull();
    });

    it('returns null without trips', () => {
      expect(listExport([])).toBeNull();
    });
  });
});

describe('route groups and sort in exports', () => {
  const { BRI } = TEST_AIRPORTS;
  const { SOF, OTP } = ROUTE_TEST_AIRPORTS;
  const t = trip({
    adults: 2,
    entries: [
      testRouteEntry('otp-dec-dear', BRI, OTP, '2026-12-05', 400),
      testRouteEntry('sof-dec', BRI, SOF, '2026-12-10', 150),
      testRouteEntry('otp-dec-cheap', BRI, OTP, '2026-12-20', 100),
      testRouteEntry('otp-jan', BRI, OTP, '2027-01-03', 120),
    ],
  });
  const shape = (doc: ExportDocument) =>
    doc.trips[0].groups.map((g) =>
      g.items.map((item) =>
        item.kind === 'destination'
          ? plain(item.destination.totalPrice)
          : item.route.options.map((o) => `${o.label}: ${plain(o.destination.totalPrice)}`),
      ),
    );

  it('makes a route group ONE item: title, then "Opzione n di N" options', () => {
    const doc = tripPage(t);
    const [route] = doc.trips[0].groups[0].items;
    expect(route.kind).toBe('route');
    if (route.kind === 'route') {
      expect(route.route.title).toBe(
        routeGroupTitle('Bari', 'Bucarest', JOURNEY_LABELS.oneWay, 'dicembre 2026'),
      );
      // Each option is a complete destination, laid out as a single one.
      expect(route.route.options[0].destination.title).toBe('Bari → Bucarest');
      expect(route.route.options[0].destination.legs).toHaveLength(1);
    }
    expect(shape(doc)).toEqual([
      [['Opzione 1 di 2: 400,00 €', 'Opzione 2 di 2: 100,00 €'], '150,00 €', '120,00 €'],
    ]);
  });

  it('follows the price sort inside groups and to place them', () => {
    expect(shape(tripPage(t, NO_ENTRY_FILTERS, 'none', 'price'))).toEqual([
      [['Opzione 1 di 2: 100,00 €', 'Opzione 2 di 2: 400,00 €'], '120,00 €', '150,00 €'],
    ]);
  });

  it('never merges across months: December and January stay apart', () => {
    expect(shape(tripPage(t, NO_ENTRY_FILTERS, 'year'))).toEqual([
      [['Opzione 1 di 2: 400,00 €', 'Opzione 2 di 2: 100,00 €'], '150,00 €'],
      ['120,00 €'],
    ]);
  });

  it('keeps single destinations as plain items, and follows the filters', () => {
    const doc = tripPage(t, { query: 'sofia', from: null, to: null });
    expect(doc.trips[0].groups[0].items.map((item) => item.kind)).toEqual(['destination']);
    expect(doc.trips[0].summary).toBe('1 destinazione · 1 opzione');
  });

  it('counts routes and options: 2 Bari-Sofia + 3 Bari-Bucarest', () => {
    const counted = trip({
      entries: [
        testRouteEntry('s1', BRI, SOF, '2026-12-01', 100),
        testRouteEntry('s2', BRI, SOF, '2026-12-02', 100),
        testRouteEntry('o1', BRI, OTP, '2026-12-03', 100),
        testRouteEntry('o2', BRI, OTP, '2026-12-04', 100),
        testRouteEntry('o3', BRI, OTP, '2027-01-04', 100),
      ],
    });
    expect(tripPage(counted).trips[0].summary).toBe('2 destinazioni · 5 opzioni');
  });

  it('applies the stored sort to the trip list export too', () => {
    const doc = buildExportDocument(
      {
        scope: 'trips',
        trips: [t],
        filters: { query: '', status: 'all' },
        grouping: 'none',
        sort: 'price',
      },
      CLOCK,
    )!;
    expect(shape(doc)[0][0]).toEqual(['Opzione 1 di 2: 100,00 €', 'Opzione 2 di 2: 400,00 €']);
  });
});

describe('entryFiltersSummary', () => {
  it('is null when nothing filters (blank search, no valid bound)', () => {
    expect(entryFiltersSummary(NO_ENTRY_FILTERS)).toBeNull();
    expect(entryFiltersSummary({ query: '   ', from: 'nonsense', to: null })).toBeNull();
  });

  it('describes the search alone', () => {
    expect(entryFiltersSummary({ query: 'praga', from: null, to: null })).toBe(
      'Filtri applicati: ricerca «praga»',
    );
  });

  it('describes open ranges and swaps reversed bounds, like the filter', () => {
    expect(entryFiltersSummary({ query: '', from: '2027-02-01', to: null })).toBe(
      'Filtri applicati: dal 01/02/2027',
    );
    expect(entryFiltersSummary({ query: '', from: null, to: '2027-02-28' })).toBe(
      'Filtri applicati: fino al 28/02/2027',
    );
    expect(entryFiltersSummary({ query: '', from: '2027-02-28', to: '2027-02-01' })).toBe(
      'Filtri applicati: dal 01/02/2027 al 28/02/2027',
    );
  });
});

describe('tripListFiltersSummary', () => {
  it('reports the status filter unless it is "Tutti"', () => {
    expect(tripListFiltersSummary({ query: '', status: 'all' })).toBeNull();
    expect(tripListFiltersSummary({ query: '', status: 'active' })).toBe(
      'Filtri applicati: stato: Attivi',
    );
    expect(tripListFiltersSummary({ query: 'mare', status: 'archived' })).toBe(
      'Filtri applicati: ricerca «mare»; stato: Archiviati',
    );
  });
});
