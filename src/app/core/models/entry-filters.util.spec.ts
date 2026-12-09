import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import {
  compareEntries,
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
import { testEntryDraft } from './test-entries.fixture';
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
