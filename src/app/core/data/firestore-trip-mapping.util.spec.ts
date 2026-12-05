import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../models/test-entries.fixture';
import type { Trip, TripEntry } from '../models/trip.model';
import {
  firestoreDocumentSize,
  stripUndefined,
  tripDocumentPath,
  tripFromFirestore,
  tripToFirestore,
} from './firestore-trip-mapping.util';

const roundTrip: TripEntry = {
  ...testEntryDraft(),
  id: 'e1',
  notes: 'Volo del mattino',
  link: 'https://example.com/volo',
};

/** One-way, no notes, no link: every optional field explicitly undefined. */
const oneWay: TripEntry = {
  ...testEntryDraft(),
  id: 'e2',
  destination: TEST_AIRPORTS.FCO,
  returnDate: undefined,
  inbound: undefined,
  notes: undefined,
  link: undefined,
};

const trip: Trip = {
  id: 't1',
  name: 'Lisbona',
  status: 'to-organize',
  adults: 2,
  notes: undefined,
  entries: [roundTrip, oneWay],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T10:30:00.000Z',
};

/** True when `value` contains `undefined` anywhere. */
function hasUndefined(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).some(hasUndefined);
  }
  return false;
}

describe('Firestore trip mapping', () => {
  describe('to Firestore', () => {
    it('leaves out the id (it is the document id) and every undefined value', () => {
      const data = tripToFirestore(trip);

      expect(data['id']).toBeUndefined();
      expect('id' in data).toBe(false);
      expect('notes' in data).toBe(false);
      expect(hasUndefined(data)).toBe(false);

      const [storedRoundTrip, storedOneWay] = data['entries'] as Record<string, unknown>[];
      expect(Object.keys(storedOneWay)).not.toEqual(
        expect.arrayContaining(['returnDate', 'inbound', 'notes', 'link']),
      );
      expect(storedRoundTrip['inbound']).toEqual(roundTrip.inbound);
      expect(storedRoundTrip['notes']).toBe('Volo del mattino');
      expect(storedRoundTrip['link']).toBe('https://example.com/volo');
    });

    it('keeps dates and timestamps as ISO strings', () => {
      const data = tripToFirestore(trip);
      const [entry] = data['entries'] as Record<string, unknown>[];

      expect(data['createdAt']).toBe('2026-01-01T00:00:00.000Z');
      expect(data['updatedAt']).toBe('2026-01-02T10:30:00.000Z');
      expect(entry['departureDate']).toBe(roundTrip.departureDate);
      expect(entry['returnDate']).toBe(roundTrip.returnDate);
    });

    it('does not modify the trip', () => {
      const copy = structuredClone(trip);
      tripToFirestore(trip);
      expect(trip).toStrictEqual(copy);
    });

    it('keeps stopovers, false flags and zero prices', () => {
      const withStops: TripEntry = {
        ...roundTrip,
        totalPrice: 0,
        outbound: {
          ...testLeg('07:00', '12:00'),
          direct: false,
          stopovers: [{ airport: TEST_AIRPORTS.FCO, arrivalTime: '08:05', departureTime: '09:00' }],
        },
      };
      const [entry] = tripToFirestore({ ...trip, entries: [withStops] })['entries'] as TripEntry[];

      expect(entry.totalPrice).toBe(0);
      expect(entry.outbound).toEqual(withStops.outbound);
    });
  });

  describe('from Firestore', () => {
    it('round-trips a trip with and without the optional fields', () => {
      const restored = tripFromFirestore('t1', tripToFirestore(trip));

      // Optional fields come back absent, which equals undefined.
      expect(restored).toEqual(trip);
      expect(restored.entries[1]).not.toHaveProperty('inbound');
      expect(restored.entries[1]).not.toHaveProperty('link');
      expect(restored.entries[0].link).toBe('https://example.com/volo');
    });

    it('takes the id from the document', () => {
      expect(tripFromFirestore('doc-id', tripToFirestore(trip)).id).toBe('doc-id');
    });

    it('gives a document without entries an empty list', () => {
      const data = tripToFirestore(trip);
      delete data['entries'];
      expect(tripFromFirestore('t1', data).entries).toEqual([]);
    });
  });

  it('strips undefined values at any depth', () => {
    expect(
      stripUndefined({
        a: 1,
        b: undefined,
        c: { d: undefined, e: [1, undefined, { f: undefined }] },
      }),
    ).toStrictEqual({
      a: 1,
      c: { e: [1, {}] },
    });
    expect(stripUndefined(null)).toBeNull();
  });

  describe('document size', () => {
    it('follows the Firestore storage size rules', () => {
      // Example from the Firestore docs: users/jeff/tasks/my_task_id → 6 + 5 + 6 + 11 + 16.
      const name = 44;
      expect(firestoreDocumentSize(['users', 'jeff', 'tasks', 'my_task_id'], {})).toBe(name + 32);
      // "type": "Personal" → 5 + 9; done: false → 5 + 1; priority: 1 → 9 + 8;
      // tags (array of strings) → 5 + 5 + 6; nothing: null → 8 + 1.
      expect(
        firestoreDocumentSize(['users', 'jeff', 'tasks', 'my_task_id'], {
          type: 'Personal',
          done: false,
          priority: 1,
          tags: ['home', 'work!'],
          nothing: null,
        }),
      ).toBe(name + 32 + 14 + 6 + 17 + 16 + 9);
    });

    it('counts UTF-8 bytes', () => {
      const ascii = firestoreDocumentSize(['a'], { n: 'e' });
      expect(firestoreDocumentSize(['a'], { n: 'è' })).toBe(ascii + 1);
    });

    it('grows with the trip', () => {
      const path = tripDocumentPath('uid', trip.id);
      const small = firestoreDocumentSize(path, tripToFirestore(trip));
      const big = firestoreDocumentSize(
        path,
        tripToFirestore({ ...trip, notes: 'x'.repeat(10_000) }),
      );
      expect(small).toBeGreaterThan(200);
      expect(big - small).toBe(10_000 + 'notes'.length + 2);
    });
  });
});
