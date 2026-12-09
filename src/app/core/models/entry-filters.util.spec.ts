import { ROUTE_TEST_AIRPORTS, TEST_AIRPORTS } from '../airports/test-airports.fixture';
import {
  compareEntries,
  compareEntriesByPrice,
  type EntryItem,
  groupRoutes,
  itemEntries,
  journeyType,
  routeKey,
  filterByDateRange,
  filterEntries,
  groupByMonth,
  groupByYear,
  groupEntries,
  hasActiveEntryFilters,
  monthLabel,
  NO_ENTRY_FILTERS,
  normalizeDateRange,
  searchEntries,
  sortEntries,
} from './entry-filters.util';
import { countStopovers } from './trip-rules.util';
import { testEntryDraft, testRouteEntry } from './test-entries.fixture';
import type { TripEntry } from './trip.model';

let nextId = 0;
function entry(
  departureDate: string,
  totalPrice = 100,
  overrides: Partial<TripEntry> = {},
): TripEntry {
  return {
    ...testEntryDraft({ departureDate, returnDate: undefined, inbound: undefined, totalPrice }),
    id: `e${++nextId}`,
    ...overrides,
  };
}

const ids = (entries: TripEntry[]) => entries.map((e) => e.id);

describe('sortEntries / compareEntries', () => {
  it('orders by departure date, then by price', () => {
    const a = entry('2027-02-12', 300);
    const b = entry('2027-02-12', 120);
    const c = entry('2027-01-31', 900);
    expect(ids(sortEntries([a, b, c]))).toEqual([c.id, b.id, a.id]);
    expect(compareEntries(a, a)).toBe(0);
  });

  it('does not mutate its input', () => {
    const list = [entry('2027-03-01'), entry('2027-01-01')];
    const before = ids(list);
    sortEntries(list);
    expect(ids(list)).toEqual(before);
  });
});

describe('monthLabel', () => {
  it('formats months in Italian', () => {
    expect(monthLabel('2027-02')).toBe('febbraio 2027');
    expect(monthLabel('2026-12')).toBe('dicembre 2026');
  });

  it('does not depend on the time zone (first and last month of a year)', () => {
    // Formatted in UTC from noon UTC: no local midnight shifting to the month before.
    expect(monthLabel('2027-01')).toBe('gennaio 2027');
    expect(monthLabel('2027-12')).toBe('dicembre 2027');
  });
});

describe('groupByMonth', () => {
  it('returns no groups for no entries', () => {
    expect(groupByMonth([])).toEqual([]);
  });

  it('groups by month of departure, chronologically, across a year boundary', () => {
    const dec31 = entry('2026-12-31');
    const jan1 = entry('2027-01-01');
    const feb1 = entry('2027-02-01');
    const jan31 = entry('2027-01-31');

    const groups = groupByMonth([feb1, jan31, dec31, jan1]);

    expect(groups.map((g) => [g.key, g.label])).toEqual([
      ['2026-12', 'dicembre 2026'],
      ['2027-01', 'gennaio 2027'],
      ['2027-02', 'febbraio 2027'],
    ]);
    expect(groups.map((g) => ids(g.entries))).toEqual([[dec31.id], [jan1.id, jan31.id], [feb1.id]]);
  });

  it('sorts the entries of a group by date, then by price (equal dates)', () => {
    const late = entry('2027-02-20', 50);
    const expensive = entry('2027-02-12', 400);
    const cheap = entry('2027-02-12', 90);

    const [group] = groupByMonth([late, expensive, cheap]);

    expect(ids(group.entries)).toEqual([cheap.id, expensive.id, late.id]);
  });
});

describe('groupByYear', () => {
  it('returns no groups for no entries', () => {
    expect(groupByYear([])).toEqual([]);
  });

  it('groups by year of departure ("2027"), chronologically', () => {
    const jan2028 = entry('2028-01-01');
    const dec2026 = entry('2026-12-31');
    const mar2027 = entry('2027-03-15');
    const jan2027 = entry('2027-01-01');

    const groups = groupByYear([jan2028, mar2027, dec2026, jan2027]);

    expect(groups.map((g) => [g.key, g.label])).toEqual([
      ['2026', '2026'],
      ['2027', '2027'],
      ['2028', '2028'],
    ]);
    expect(groups.map((g) => ids(g.entries))).toEqual([
      [dec2026.id],
      [jan2027.id, mar2027.id],
      [jan2028.id],
    ]);
  });

  it('sorts the entries of a year by departure date, then by price', () => {
    const decCheap = entry('2027-12-01', 80);
    const febExpensive = entry('2027-02-12', 400);
    const febCheap = entry('2027-02-12', 90);
    const jan = entry('2027-01-20', 999);

    const [group] = groupByYear([decCheap, febExpensive, jan, febCheap]);

    expect(ids(group.entries)).toEqual([jan.id, febCheap.id, febExpensive.id, decCheap.id]);
  });

  it('does not mutate its input', () => {
    const list = [entry('2028-03-01'), entry('2027-01-01')];
    const before = ids(list);
    groupByYear(list);
    expect(ids(list)).toEqual(before);
  });
});

describe('filterByDateRange', () => {
  const jan31 = entry('2027-01-31');
  const feb1 = entry('2027-02-01');
  const feb15 = entry('2027-02-15');
  const feb28 = entry('2027-02-28');
  const mar1 = entry('2027-03-01');
  const all = [jan31, feb1, feb15, feb28, mar1];

  it('keeps everything without bounds', () => {
    expect(ids(filterByDateRange(all))).toEqual(ids(all));
    expect(ids(filterByDateRange(all, null, null))).toEqual(ids(all));
    expect(ids(filterByDateRange(all, '', ''))).toEqual(ids(all));
  });

  it('includes both bounds', () => {
    expect(ids(filterByDateRange(all, '2027-02-01', '2027-02-28'))).toEqual([
      feb1.id,
      feb15.id,
      feb28.id,
    ]);
  });

  it('accepts a single day (from = to)', () => {
    expect(ids(filterByDateRange(all, '2027-02-15', '2027-02-15'))).toEqual([feb15.id]);
  });

  it('leaves a side open when a bound is missing', () => {
    expect(ids(filterByDateRange(all, '2027-02-28'))).toEqual([feb28.id, mar1.id]);
    expect(ids(filterByDateRange(all, undefined, '2027-02-01'))).toEqual([jan31.id, feb1.id]);
  });

  it('swaps reversed bounds instead of failing', () => {
    expect(ids(filterByDateRange(all, '2027-02-28', '2027-02-01'))).toEqual(
      ids(filterByDateRange(all, '2027-02-01', '2027-02-28')),
    );
  });

  it('ignores a malformed bound', () => {
    expect(ids(filterByDateRange(all, '01/02/2027', '2027-01-31'))).toEqual([jan31.id]);
  });

  it('keeps the input order', () => {
    expect(ids(filterByDateRange([mar1, jan31], '2027-01-01'))).toEqual([mar1.id, jan31.id]);
  });
});

describe('searchEntries', () => {
  const prague = entry('2027-02-01', 100, { notes: 'Hotel vicino al Castello' });
  const london = entry('2027-02-02', 100, {
    destination: TEST_AIRPORTS.LHR,
    outbound: {
      direct: false,
      departureTime: '07:00',
      arrivalTime: '13:00',
      stopovers: [{ airport: TEST_AIRPORTS.ZRH, arrivalTime: '09:00', departureTime: '11:00' }],
    },
  });
  const newYork = entry('2027-02-03', 100, {
    origin: TEST_AIRPORTS.FCO,
    destination: TEST_AIRPORTS.JFK,
  });
  const all = [prague, london, newYork];
  const find = (query: string) => ids(searchEntries(all, query));

  it('returns everything for a blank query', () => {
    expect(find('')).toEqual(ids(all));
    expect(find('   ')).toEqual(ids(all));
  });

  it('matches IATA code, city, airport name and Italian country name', () => {
    expect(find('jfk')).toEqual([newYork.id]);
    expect(find('Londra')).toEqual([london.id]);
    expect(find('heathrow')).toEqual([london.id]);
    expect(find('Stati Uniti')).toEqual([newYork.id]);
  });

  it('matches the origin as well as the destination', () => {
    expect(find('Fiumicino')).toEqual([newYork.id]);
    expect(find('BRI')).toEqual([prague.id, london.id]);
  });

  it('matches stopover airports', () => {
    expect(find('zurigo')).toEqual([london.id]);
    expect(find('ZRH')).toEqual([london.id]);
  });

  it('matches the notes', () => {
    expect(find('castello')).toEqual([prague.id]);
  });

  it('ignores case and accents in query and data', () => {
    expect(find('PRAGA')).toEqual([prague.id]);
    expect(find('cèchia')).toEqual([prague.id]);
    expect(find('zürich')).toEqual([london.id]); // the airport name "Zürich Airport"
  });

  it('keeps entries matching ANY word of a multi-word query', () => {
    expect(find('praga  londra')).toEqual([prague.id, london.id]);
    expect(find('nowhere jfk')).toEqual([newYork.id]);
    expect(find('nowhere nothing')).toEqual([]);
  });

  it('matches an alias when the stored snapshot carries one', () => {
    const withAlias = entry('2027-02-04', 100, {
      destination: { ...TEST_AIRPORTS.FCO, aliases: ['Rome'] } as TripEntry['destination'],
    });
    expect(ids(searchEntries([withAlias, prague], 'rome'))).toEqual([withAlias.id]);
  });
});

describe('groupEntries', () => {
  const list = [entry('2027-02-12', 300), entry('2027-01-31'), entry('2028-02-01')];

  it('without grouping: one group "all" without label, sorted', () => {
    const groups = groupEntries(list, 'none');
    expect(groups.map((g) => [g.key, g.label])).toEqual([['all', '']]);
    expect(ids(groups[0].entries)).toEqual(ids(sortEntries(list)));
  });

  it('by month and by year, as groupByMonth / groupByYear', () => {
    expect(groupEntries(list, 'month')).toEqual(groupByMonth(list));
    expect(groupEntries(list, 'year')).toEqual(groupByYear(list));
  });

  it('gives no groups for no entries', () => {
    expect(groupEntries([], 'none')).toEqual([]);
    expect(groupEntries([], 'month')).toEqual([]);
  });
});

describe('normalizeDateRange / hasActiveEntryFilters / filterEntries', () => {
  it('drops malformed bounds and swaps reversed ones', () => {
    expect(normalizeDateRange('2027-03-01', '2027-02-01')).toEqual({
      from: '2027-02-01',
      to: '2027-03-01',
    });
    expect(normalizeDateRange('03/01/2027', null)).toEqual({ from: undefined, to: undefined });
  });

  it('is active with a search word or a valid bound', () => {
    expect(hasActiveEntryFilters(NO_ENTRY_FILTERS)).toBe(false);
    expect(hasActiveEntryFilters({ query: '  ', from: 'x', to: null })).toBe(false);
    expect(hasActiveEntryFilters({ query: 'bari', from: null, to: null })).toBe(true);
    expect(hasActiveEntryFilters({ query: '', from: null, to: '2027-01-01' })).toBe(true);
  });

  it('applies search AND date range', () => {
    const prague = entry('2027-02-10');
    const london = entry('2027-02-11', 100, { destination: TEST_AIRPORTS.LHR });
    const late = entry('2027-05-01');
    const filters = { query: 'praga', from: '2027-02-01', to: '2027-02-28' };
    expect(ids(filterEntries([prague, london, late], filters))).toEqual([prague.id]);
  });
});

const { BRI, PRG } = TEST_AIRPORTS;
const { SOF, OTP } = ROUTE_TEST_AIRPORTS;

/** Item shapes, compactly: an id for a plain entry, an array of ids for a route group. */
const shape = (items: EntryItem[]) =>
  items.map((item) => (item.kind === 'entry' ? item.entry.id : ids(item.entries)));

describe('sorting by price per adult', () => {
  const cheapLate = testRouteEntry('cheap-late', BRI, PRG, '2027-03-01', 90);
  const cheapEarly = testRouteEntry('cheap-early', BRI, PRG, '2027-01-10', 90);
  const dear = testRouteEntry('dear', BRI, PRG, '2026-12-01', 400);

  it('orders by price, ties broken by departure date', () => {
    expect(ids(sortEntries([dear, cheapLate, cheapEarly], 'price'))).toEqual([
      'cheap-early',
      'cheap-late',
      'dear',
    ]);
    expect(compareEntriesByPrice(cheapEarly, cheapEarly)).toBe(0);
  });

  it('defaults to the date sort', () => {
    expect(ids(sortEntries([cheapLate, dear, cheapEarly]))).toEqual([
      'dear',
      'cheap-early',
      'cheap-late',
    ]);
  });

  it('applies inside each section, sections staying chronological', () => {
    const jan = testRouteEntry('jan', BRI, SOF, '2027-01-20', 50);
    const sections = groupEntries([dear, cheapLate, cheapEarly, jan], 'year', 'price');
    expect(sections.map((s) => s.key)).toEqual(['2026', '2027']);
    expect(ids(sections[1].entries)).toEqual(['jan', 'cheap-early', 'cheap-late']);
  });
});

describe('routeKey / journeyType', () => {
  it('combines the airports, the journey type and the year-month', () => {
    const oneWay = testRouteEntry('a', BRI, OTP, '2026-12-05', 100);
    const roundTrip = testRouteEntry('b', BRI, OTP, '2026-12-05', 100, true);
    expect(journeyType(oneWay)).toBe('one-way');
    expect(journeyType(roundTrip)).toBe('round-trip');
    expect(routeKey(oneWay)).toBe('BRI>OTP|one-way|2026-12');
    expect(routeKey(roundTrip)).toBe('BRI>OTP|round-trip|2026-12');
  });
});

describe('groupRoutes', () => {
  it('keeps a single entry as a plain entry', () => {
    const only = testRouteEntry('only', BRI, OTP, '2026-12-05', 100);
    expect(groupRoutes([only])).toEqual([{ kind: 'entry', key: 'only', entry: only }]);
  });

  it('merges two dates in the same month and year into one group', () => {
    const a = testRouteEntry('a', BRI, OTP, '2026-12-05', 100);
    const b = testRouteEntry('b', BRI, OTP, '2026-12-28', 80);
    const items = groupRoutes([b, a]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'route', key: 'BRI>OTP|one-way|2026-12' });
    expect(shape(items)).toEqual([['a', 'b']]);
  });

  it('keeps December 2026 and December 2027 apart (same month, other year)', () => {
    const items = groupRoutes([
      testRouteEntry('dec26', BRI, OTP, '2026-12-05', 100),
      testRouteEntry('dec27', BRI, OTP, '2027-12-05', 100),
    ]);
    expect(shape(items)).toEqual(['dec26', 'dec27']);
  });

  it('keeps December 2026 and January 2027 apart (year boundary)', () => {
    const items = groupRoutes([
      testRouteEntry('dec-a', BRI, OTP, '2026-12-20', 100),
      testRouteEntry('dec-b', BRI, OTP, '2026-12-30', 120),
      testRouteEntry('jan-a', BRI, OTP, '2027-01-02', 90),
      testRouteEntry('jan-b', BRI, OTP, '2027-01-09', 95),
    ]);
    expect(items.map((item) => item.key)).toEqual([
      'BRI>OTP|one-way|2026-12',
      'BRI>OTP|one-way|2027-01',
    ]);
    expect(shape(items)).toEqual([
      ['dec-a', 'dec-b'],
      ['jan-a', 'jan-b'],
    ]);
  });

  it('separates one-way and round-trip entries of the same route and month', () => {
    const items = groupRoutes([
      testRouteEntry('ow', BRI, OTP, '2026-12-05', 100),
      testRouteEntry('rt', BRI, OTP, '2026-12-06', 100, true),
    ]);
    expect(shape(items)).toEqual(['ow', 'rt']);
  });

  it('separates other airports, in either direction', () => {
    const items = groupRoutes([
      testRouteEntry('bri-sof', BRI, SOF, '2026-12-05', 100),
      testRouteEntry('bri-otp', BRI, OTP, '2026-12-06', 100),
      testRouteEntry('otp-bri', OTP, BRI, '2026-12-07', 100),
    ]);
    expect(shape(items)).toEqual(['bri-sof', 'bri-otp', 'otp-bri']);
  });

  it('date sort: cards by date, groups placed by their earliest card', () => {
    const items = groupRoutes(
      [
        testRouteEntry('otp-2', BRI, OTP, '2026-12-20', 50),
        testRouteEntry('sof-1', BRI, SOF, '2026-12-10', 300),
        testRouteEntry('otp-1', BRI, OTP, '2026-12-03', 200),
        testRouteEntry('sof-2', BRI, SOF, '2026-12-11', 100),
      ],
      'date',
    );
    expect(shape(items)).toEqual([
      ['otp-1', 'otp-2'],
      ['sof-1', 'sof-2'],
    ]);
  });

  it('price sort: cards by price, groups placed by their cheapest card', () => {
    const items = groupRoutes(
      [
        testRouteEntry('otp-dear', BRI, OTP, '2026-12-03', 200),
        testRouteEntry('sof-mid', BRI, SOF, '2026-12-10', 120),
        testRouteEntry('otp-cheap', BRI, OTP, '2026-12-20', 50),
        testRouteEntry('lone', BRI, PRG, '2026-12-01', 80),
        testRouteEntry('sof-dear', BRI, SOF, '2026-12-11', 300),
      ],
      'price',
    );
    expect(shape(items)).toEqual([['otp-cheap', 'otp-dear'], 'lone', ['sof-mid', 'sof-dear']]);
  });

  it('price ties inside a group are broken by date', () => {
    const items = groupRoutes(
      [
        testRouteEntry('late', BRI, OTP, '2026-12-20', 100),
        testRouteEntry('early', BRI, OTP, '2026-12-02', 100),
      ],
      'price',
    );
    expect(shape(items)).toEqual([['early', 'late']]);
  });

  it('itemEntries gives the entries of either kind', () => {
    const [group, lone] = groupRoutes([
      testRouteEntry('a', BRI, OTP, '2026-12-01', 100),
      testRouteEntry('b', BRI, OTP, '2026-12-02', 100),
      testRouteEntry('c', BRI, SOF, '2026-12-03', 100),
    ]);
    expect(ids(itemEntries(group))).toEqual(['a', 'b']);
    expect(ids(itemEntries(lone))).toEqual(['c']);
  });

  it('runs after the sections: route groups never cross a section', () => {
    const sections = groupEntries(
      [
        testRouteEntry('dec', BRI, OTP, '2026-12-30', 100),
        testRouteEntry('jan-1', BRI, OTP, '2027-01-02', 100),
        testRouteEntry('jan-2', BRI, OTP, '2027-01-05', 100),
      ],
      'none',
    );
    expect(shape(sections[0].items)).toEqual(['dec', ['jan-1', 'jan-2']]);
  });
});

describe('stopovers of the filtered entries', () => {
  const zrh = {
    direct: false,
    departureTime: '07:00',
    arrivalTime: '15:00',
    stopovers: [{ airport: TEST_AIRPORTS.ZRH, arrivalTime: '10:00', departureTime: '11:00' }],
  };
  const withStop = testRouteEntry('stop', BRI, PRG, '2027-02-10', 100);
  const list = [
    { ...withStop, outbound: zrh },
    testRouteEntry('direct', BRI, SOF, '2027-03-10', 100),
  ];
  const stopsShown = (filters: typeof NO_ENTRY_FILTERS) =>
    countStopovers({ entries: filterEntries(list, filters) });

  it('counts every stopover without filters', () => {
    expect(stopsShown(NO_ENTRY_FILTERS)).toBe(1);
  });

  it('never counts an entry hidden by the date range or the search', () => {
    expect(stopsShown({ query: '', from: '2027-03-01', to: null })).toBe(0);
    expect(stopsShown({ query: 'sofia', from: null, to: null })).toBe(0);
    expect(stopsShown({ query: 'praga', from: null, to: null })).toBe(1);
  });
});
