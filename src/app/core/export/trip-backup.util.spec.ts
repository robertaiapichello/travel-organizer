import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import type { Trip } from '../models/trip.model';
import {
  BACKUP_ERROR_LABELS as E,
  backupProblemMessage,
  unsupportedBackupVersionMessage,
} from '../../shared/labels.constants';
import { sampleTrips } from './sample-export.fixture';
import { BACKUP_APP, BACKUP_VERSION, type TripBackup } from './trip-backup.model';
import { createBackup, parseBackup, serializeBackup } from './trip-backup.util';

/* eslint-disable @typescript-eslint/no-explicit-any -- tests corrupt the JSON on purpose */

const NOW = new Date('2026-12-09T11:39:00.000Z');

/** A valid backup as plain JSON data, ready to be corrupted. */
function backupData(trips: Trip[] = sampleTrips()): any {
  return JSON.parse(serializeBackup(createBackup(trips, NOW)));
}

function withoutId<T extends { id: string }>(value: T): Omit<T, 'id'> {
  const copy: Partial<T> = { ...value };
  delete copy.id;
  return copy as Omit<T, 'id'>;
}

const parse = (data: unknown) => parseBackup(JSON.stringify(data));

function errorOf(data: unknown): string {
  const result = parse(data);
  if (result.ok) {
    throw new Error('expected an invalid backup');
  }
  return result.error;
}

describe('createBackup / serializeBackup', () => {
  it('writes app, version, export time and the complete trips', () => {
    const trips = sampleTrips();
    const backup: TripBackup = createBackup(trips, NOW);
    expect(backup).toEqual({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: '2026-12-09T11:39:00.000Z',
      trips,
    });
    expect(backup.trips).not.toBe(trips);
    expect(backup.trips.map((t) => t.entries.length)).toEqual([2, 1, 0]);
  });

  it('serializes readable JSON without undefined fields', () => {
    const [trip] = sampleTrips();
    const text = serializeBackup(createBackup([{ ...trip, notes: undefined }], NOW));
    expect(text).toContain('\n  "app": "travel-organizer",');
    expect(text).not.toContain('"notes": undefined');
    expect(JSON.parse(text).trips[0]).not.toHaveProperty('notes');
  });
});

describe('parseBackup', () => {
  it('round-trips an export: every trip and destination, without ids or timestamps', () => {
    const trips = sampleTrips();
    const result = parseBackup(serializeBackup(createBackup(trips, NOW)));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.exportedAt).toBe('2026-12-09T11:39:00.000Z');
    expect(result.trips).toEqual(
      trips.map(({ name, status, adults, notes, entries }) => ({
        trip: notes === undefined ? { name, status, adults } : { name, status, adults, notes },
        entries: entries.map((entry) => withoutId(entry)),
      })),
    );
  });

  it('drops unknown fields and blank optional texts', () => {
    const data = backupData();
    data.extra = true;
    data.trips[0].owner = 'someone';
    data.trips[0].entries[0].origin.aliases = ['Bari'];
    data.trips[0].entries[0].notes = '   ';
    data.trips[0].entries[0].link = '';
    const result = parse(data);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.trips[0].trip).not.toHaveProperty('owner');
    expect(result.trips[0].entries[0].origin).toEqual(TEST_AIRPORTS.BRI);
    expect(result.trips[0].entries[0]).not.toHaveProperty('notes');
    expect(result.trips[0].entries[0]).not.toHaveProperty('link');
  });

  describe('refuses files that are not backups', () => {
    it('not JSON', () => {
      expect(parseBackup('{ not json')).toEqual({ ok: false, error: E.notJson });
      expect(parseBackup('')).toEqual({ ok: false, error: E.notJson });
    });

    it('JSON of another app or shape', () => {
      expect(errorOf([])).toBe(E.wrongApp);
      expect(errorOf('travel-organizer')).toBe(E.wrongApp);
      expect(errorOf(null)).toBe(E.wrongApp);
      expect(errorOf({ ...backupData(), app: 'other-app' })).toBe(E.wrongApp);
      expect(errorOf({ trips: [] })).toBe(E.wrongApp);
    });

    it('without trips', () => {
      expect(errorOf({ ...backupData(), trips: [] })).toBe(E.noTrips);
      expect(errorOf({ ...backupData(), trips: undefined })).toBe(
        backupProblemMessage([], E.trips),
      );
    });
  });

  describe('versions', () => {
    it('accepts version 1', () => {
      expect(parse({ ...backupData(), version: 1 }).ok).toBe(true);
    });

    it('refuses a later version with an "update the app" message', () => {
      expect(errorOf({ ...backupData(), version: 2 })).toBe(unsupportedBackupVersionMessage(2));
    });

    it('refuses a missing or malformed version', () => {
      for (const version of [undefined, '1', 0, -1, 1.5, null]) {
        expect(errorOf({ ...backupData(), version })).toBe(backupProblemMessage([], E.version));
      }
    });
  });

  describe('reports the first invalid content, with its location', () => {
    const trip1 = 'Viaggio 1 («Città d’Europa: Praga & Zurigo»)';
    const entry1 = 'destinazione 1';
    const cases: [string, (data: any) => void, string[], string][] = [
      ['export time', (d) => (d.exportedAt = 'ieri'), [], E.exportedAt],
      ['trip not an object', (d) => (d.trips[1] = 42), ['Viaggio 2'], E.object],
      ['trip id', (d) => delete d.trips[0].id, [trip1], E.id],
      ['trip timestamps', (d) => (d.trips[0].updatedAt = '2026-13-45'), [trip1], E.timestamps],
      ['name', (d) => (d.trips[0].name = '  '), ['Viaggio 1'], E.name],
      ['status', (d) => (d.trips[0].status = 'done'), [trip1], E.status],
      ['adults 0', (d) => (d.trips[0].adults = 0), [trip1], E.adults],
      ['adults 1.5', (d) => (d.trips[0].adults = 1.5), [trip1], E.adults],
      ['trip notes', (d) => (d.trips[0].notes = 7), [trip1], E.notes],
      ['entries', (d) => (d.trips[0].entries = {}), [trip1], E.entries],
      ['entry id', (d) => delete d.trips[0].entries[0].id, [trip1, entry1], E.id],
      [
        'airport without tz',
        (d) => delete d.trips[0].entries[0].origin.tz,
        [trip1, entry1],
        E.airport,
      ],
      [
        'unknown time zone',
        (d) => (d.trips[0].entries[0].destination.tz = 'Mars/Olympus'),
        [trip1, entry1],
        E.airport,
      ],
      [
        'malformed IATA code',
        (d) => (d.trips[0].entries[0].origin.iata = 'bari'),
        [trip1, entry1],
        E.airport,
      ],
      [
        'same airports',
        (d) => (d.trips[0].entries[0].destination = d.trips[0].entries[0].origin),
        [trip1, entry1],
        E.sameAirport,
      ],
      [
        'impossible date',
        (d) => (d.trips[0].entries[0].departureDate = '2026-02-30'),
        [trip1, entry1],
        E.departureDate,
      ],
      [
        'Italian date format',
        (d) => (d.trips[0].entries[0].departureDate = '10/05/2026'),
        [trip1, entry1],
        E.departureDate,
      ],
      [
        'return before departure',
        (d) => (d.trips[0].entries[0].returnDate = '2026-05-01'),
        [trip1, entry1],
        E.returnDate,
      ],
      [
        'inbound without return date',
        (d) => delete d.trips[0].entries[0].returnDate,
        [trip1, entry1],
        E.inboundMismatch,
      ],
      [
        'time not HH:mm',
        (d) => (d.trips[0].entries[0].outbound.departureTime = '7:00'),
        [trip1, entry1],
        E.leg,
      ],
      [
        'time 24:00',
        (d) => (d.trips[0].entries[0].inbound.arrivalTime = '24:00'),
        [trip1, entry1],
        E.leg,
      ],
      [
        'direct leg with stopovers',
        (d) => (d.trips[0].entries[0].outbound.direct = true),
        [trip1, entry1],
        E.leg,
      ],
      [
        'stopover time',
        (d) => (d.trips[0].entries[0].outbound.stopovers[0].arrivalTime = 'x'),
        [trip1, entry1],
        E.leg,
      ],
      [
        'stopover airport',
        (d) => (d.trips[0].entries[0].outbound.stopovers[0].airport = 'ZRH'),
        [trip1, entry1],
        E.airport,
      ],
      [
        'inbound before the outbound arrival',
        (d) => {
          d.trips[0].entries[0].returnDate = d.trips[0].entries[0].departureDate;
          d.trips[0].entries[0].inbound.departureTime = '06:00';
        },
        [trip1, entry1],
        E.legTimes,
      ],
      ['negative price', (d) => (d.trips[0].entries[0].totalPrice = -5), [trip1, entry1], E.price],
      [
        'price as text',
        (d) => (d.trips[0].entries[0].totalPrice = '300'),
        [trip1, entry1],
        E.price,
      ],
      ['baggage', (d) => (d.trips[0].entries[0].baggage = 'big'), [trip1, entry1], E.baggage],
      [
        'link not http',
        (d) => (d.trips[0].entries[0].link = 'javascript:alert(1)'),
        [trip1, entry1],
        E.link,
      ],
      [
        'second destination',
        (d) => (d.trips[0].entries[1].baggage = null),
        [trip1, 'destinazione 2'],
        E.baggage,
      ],
    ];

    it.each(cases)('%s', (_name, corrupt, location, problem) => {
      const data = backupData();
      corrupt(data);
      expect(errorOf(data)).toBe(backupProblemMessage(location, problem));
    });

    it('stops at the first problem: an invalid last trip refuses the whole file', () => {
      const data = backupData();
      data.trips[2].status = 'nope';
      expect(errorOf(data)).toBe(
        backupProblemMessage(['Viaggio 3 («Senza destinazioni»)'], E.status),
      );
    });
  });

  it('refuses a trip too large to be stored as one document', () => {
    const data = backupData();
    data.trips[1].notes = 'x'.repeat(950_000);
    expect(errorOf(data)).toBe(backupProblemMessage(['Viaggio 2 («Thailandia»)'], E.tripTooLarge));
  });
});
