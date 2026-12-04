import { testEntryDraft } from '../models/test-entries.fixture';
import type { Trip } from '../models/trip.model';
import { isEntryV2, migrateTripToV2 } from './trip-migrations.util';

const v1Entry = {
  id: 'old',
  origin: 'Bari',
  destination: 'Lisbona',
  departureDate: '2026-05-10',
  returnDate: '2026-05-17',
  totalPrice: 300,
  direct: true,
  baggage: 'carry-on',
};
const v2Entry = { ...testEntryDraft(), id: 'new' };

const trip = (entries: unknown[]): Trip => ({
  id: 't1',
  name: 'Lisbona',
  status: 'to-organize',
  adults: 2,
  notes: 'note',
  entries: entries as Trip['entries'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
});

describe('trip migrations v1 -> v2', () => {
  it('recognises the v2 entry shape', () => {
    expect(isEntryV2(v2Entry)).toBe(true);
    expect(isEntryV2({ ...v2Entry, inbound: undefined })).toBe(true);
    expect(isEntryV2(v1Entry)).toBe(false);
    expect(isEntryV2({ ...v2Entry, outbound: undefined })).toBe(false);
    expect(isEntryV2({ ...v2Entry, inbound: 'x' })).toBe(false);
    expect(isEntryV2(null)).toBe(false);
  });

  it('discards v1 entries and keeps the trip and its v2 entries', () => {
    expect(migrateTripToV2(trip([v1Entry, v2Entry]))).toEqual(trip([v2Entry]));
  });

  it('handles a trip without entries', () => {
    const noEntries = { ...trip([]), entries: undefined } as unknown as Trip;
    expect(migrateTripToV2(noEntries).entries).toEqual([]);
  });
});
