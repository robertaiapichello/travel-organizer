import { TEST_AIRPORTS } from '../airports/test-airports';
import {
  compareEntries,
  dayLabel,
  filterByDateRange,
  groupByDay,
  groupByMonth,
  monthLabel,
  searchEntries,
  sortEntries,
} from './entry-filters';
import { testEntryDraft } from './test-entries';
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

describe('labels', () => {
  it('formats months and days in Italian', () => {
    expect(monthLabel('2027-02')).toBe('febbraio 2027');
    expect(monthLabel('2026-12')).toBe('dicembre 2026');
    expect(dayLabel('2027-02-12')).toBe('ven 12 feb 2027');
    expect(dayLabel('2027-01-01')).toBe('ven 1 gen 2027');
  });

  it('does not depend on the time zone (first and last day of a month)', () => {
    // Formatted in UTC from noon UTC: no local midnight shifting to the day before.
    expect(dayLabel('2027-03-01')).toBe('lun 1 mar 2027');
    expect(dayLabel('2027-02-28')).toBe('dom 28 feb 2027');
    expect(dayLabel('2028-02-29')).toBe('mar 29 feb 2028');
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

describe('groupByDay', () => {
  it('groups by day of departure, chronologically, cheapest first', () => {
    const feb28 = entry('2027-02-28', 200);
    const mar1Expensive = entry('2027-03-01', 300);
    const mar1Cheap = entry('2027-03-01', 100);

    const groups = groupByDay([mar1Expensive, feb28, mar1Cheap]);

    expect(groups.map((g) => [g.key, g.label])).toEqual([
      ['2027-02-28', 'dom 28 feb 2027'],
      ['2027-03-01', 'lun 1 mar 2027'],
    ]);
    expect(groups.map((g) => ids(g.entries))).toEqual([
      [feb28.id],
      [mar1Cheap.id, mar1Expensive.id],
    ]);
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
