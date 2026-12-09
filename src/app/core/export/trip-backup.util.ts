import {
  BACKUP_ERROR_LABELS as E,
  backupEntryLocation,
  backupProblemMessage,
  backupTripLocation,
  unsupportedBackupVersionMessage,
} from '../../shared/labels.constants';
import {
  firestoreDocumentSize,
  TRIP_DOCUMENT_MAX_BYTES,
  tripDocumentPath,
  tripToFirestore,
} from '../data/firestore-trip-mapping.util';
import type { Airport } from '../models/airport.model';
import { entryLegsProblem, isValidAdults, isValidDateRange } from '../models/trip-rules.util';
import {
  BAGGAGE_OPTIONS,
  type BaggageOption,
  type FlightLeg,
  type Stopover,
  type Trip,
  type TripEntryDraft,
  TRIP_STATUSES,
  type TripStatus,
} from '../models/trip.model';
import { fromIsoDate } from '../utils/iso-date.util';
import { isValidTime } from '../utils/zoned-time.util';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  type BackupParseResult,
  type TripBackup,
  type TripImport,
} from './trip-backup.model';

/** Larger files are refused before reading them (a trip is at most ~900 kB). */
export const BACKUP_MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * The backup of `trips`: complete copies (every destination, ids and timestamps), never
 * filtered. `undefined` fields are dropped, as JSON does.
 */
export function createBackup(trips: readonly Trip[], now = new Date()): TripBackup {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    trips: JSON.parse(JSON.stringify(trips)) as Trip[],
  };
}

/** The backup as a readable JSON file (2-space indentation). */
export function serializeBackup(backup: TripBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

/**
 * Reads and validates a backup file, ALL OR NOTHING: either every trip is valid and
 * the result lists them, ready for TripStore.importTrip, or the result is the first
 * problem found, as an Italian message. Checks the structure, the types, ISO dates,
 * HH:mm times, airports (IATA code, real time zone), legs and stopovers, the store's
 * rules and the size limit of one stored trip. Unknown fields are dropped.
 */
export function parseBackup(text: string): BackupParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: E.notJson };
  }
  if (!isObject(data) || data['app'] !== BACKUP_APP) {
    return { ok: false, error: E.wrongApp };
  }
  const version = data['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: backupProblemMessage([], E.version) };
  }
  if (version > BACKUP_VERSION) {
    return { ok: false, error: unsupportedBackupVersionMessage(version) };
  }
  try {
    const exportedAt = timestamp(data['exportedAt'], [], E.exportedAt);
    const trips = data['trips'];
    if (!Array.isArray(trips)) {
      throw new BackupProblem([], E.trips);
    }
    if (!trips.length) {
      return { ok: false, error: E.noTrips };
    }
    return { ok: true, exportedAt, trips: trips.map(readTrip) };
  } catch (e) {
    if (e instanceof BackupProblem) {
      return { ok: false, error: backupProblemMessage(e.location, e.problem) };
    }
    throw e;
  }
}

/** A validation failure: where (trip, destination) and what. */
class BackupProblem extends Error {
  constructor(
    readonly location: string[],
    readonly problem: string,
  ) {
    super(problem);
  }
}

function readTrip(value: unknown, index: number): TripImport {
  const where = [backupTripLocation(index, isObject(value) ? value['name'] : undefined)];
  if (!isObject(value)) {
    throw new BackupProblem(where, E.object);
  }
  check(nonEmptyString(value['id']), where, E.id);
  timestamp(value['createdAt'], where, E.timestamps);
  timestamp(value['updatedAt'], where, E.timestamps);
  check(nonEmptyString(value['name']), where, E.name);
  check(oneOf(value['status'], TRIP_STATUSES), where, E.status);
  check(typeof value['adults'] === 'number' && isValidAdults(value['adults']), where, E.adults);
  const notes = optionalString(value['notes'], where, E.notes);
  check(Array.isArray(value['entries']), where, E.entries);

  const result: TripImport = {
    trip: {
      name: value['name'] as string,
      status: value['status'] as TripStatus,
      adults: value['adults'] as number,
      ...(notes !== undefined && { notes }),
    },
    entries: (value['entries'] as unknown[]).map((entry, i) =>
      readEntry(entry, [...where, backupEntryLocation(i)]),
    ),
  };
  check(fitsInOneDocument(result), where, E.tripTooLarge);
  return result;
}

function readEntry(value: unknown, where: string[]): TripEntryDraft {
  if (!isObject(value)) {
    throw new BackupProblem(where, E.object);
  }
  check(nonEmptyString(value['id']), where, E.id);
  const origin = readAirport(value['origin'], where);
  const destination = readAirport(value['destination'], where);
  check(origin.iata !== destination.iata, where, E.sameAirport);

  const departureDate = value['departureDate'];
  check(isIsoDate(departureDate), where, E.departureDate);
  const returnDate = value['returnDate'];
  check(
    returnDate === undefined ||
      (isIsoDate(returnDate) && isValidDateRange(departureDate as string, returnDate)),
    where,
    E.returnDate,
  );
  check((returnDate === undefined) === (value['inbound'] === undefined), where, E.inboundMismatch);

  const totalPrice = value['totalPrice'];
  check(
    typeof totalPrice === 'number' && Number.isFinite(totalPrice) && totalPrice >= 0,
    where,
    E.price,
  );
  check(oneOf(value['baggage'], BAGGAGE_OPTIONS), where, E.baggage);
  const notes = optionalString(value['notes'], where, E.notes);
  const link = optionalString(value['link'], where, E.link);
  check(link === undefined || isHttpUrl(link), where, E.link);

  const entry: TripEntryDraft = {
    origin,
    destination,
    departureDate: departureDate as string,
    ...(returnDate !== undefined && { returnDate: returnDate as string }),
    outbound: readLeg(value['outbound'], where),
    ...(value['inbound'] !== undefined && { inbound: readLeg(value['inbound'], where) }),
    totalPrice: totalPrice as number,
    baggage: value['baggage'] as BaggageOption,
    ...(notes !== undefined && { notes }),
    ...(link !== undefined && { link }),
  };
  // The store's cross-field rules (resolved leg times, inbound after outbound).
  let problem: string | null;
  try {
    problem = entryLegsProblem(entry);
  } catch {
    problem = 'unresolvable';
  }
  check(!problem, where, E.legTimes);
  return entry;
}

function readLeg(value: unknown, where: string[]): FlightLeg {
  check(
    isObject(value) &&
      typeof value['direct'] === 'boolean' &&
      isValidTime(value['departureTime'] as string) &&
      isValidTime(value['arrivalTime'] as string) &&
      Array.isArray(value['stopovers']) &&
      (!value['direct'] || !value['stopovers'].length),
    where,
    E.leg,
  );
  const leg = value as Record<string, unknown>;
  return {
    direct: leg['direct'] as boolean,
    departureTime: leg['departureTime'] as string,
    arrivalTime: leg['arrivalTime'] as string,
    stopovers: (leg['stopovers'] as unknown[]).map((stop) => readStopover(stop, where)),
  };
}

function readStopover(value: unknown, where: string[]): Stopover {
  check(
    isObject(value) &&
      isValidTime(value['arrivalTime'] as string) &&
      isValidTime(value['departureTime'] as string),
    where,
    E.leg,
  );
  const stop = value as Record<string, unknown>;
  return {
    airport: readAirport(stop['airport'], where),
    arrivalTime: stop['arrivalTime'] as string,
    departureTime: stop['departureTime'] as string,
  };
}

function readAirport(value: unknown, where: string[]): Airport {
  check(
    isObject(value) &&
      typeof value['iata'] === 'string' &&
      /^[A-Z0-9]{3}$/.test(value['iata']) &&
      typeof value['name'] === 'string' &&
      typeof value['city'] === 'string' &&
      typeof value['country'] === 'string' &&
      isTimeZone(value['tz']),
    where,
    E.airport,
  );
  const airport = value as Record<string, string>;
  return {
    iata: airport['iata'],
    name: airport['name'],
    city: airport['city'],
    country: airport['country'],
    tz: airport['tz'],
  };
}

// A user id and a trip id as long as real ones: the stored size depends on the path.
const SIZE_CHECK_UID = 'x'.repeat(28);
const SIZE_CHECK_ID = 'x'.repeat(36);
const SIZE_CHECK_TIMESTAMP = new Date(0).toISOString();

/** True when the trip, once imported (new ids), fits the size limit of one document. */
function fitsInOneDocument({ trip, entries }: TripImport): boolean {
  const stored: Trip = {
    ...trip,
    id: SIZE_CHECK_ID,
    entries: entries.map((entry) => ({ ...entry, id: SIZE_CHECK_ID })),
    createdAt: SIZE_CHECK_TIMESTAMP,
    updatedAt: SIZE_CHECK_TIMESTAMP,
  };
  const path = tripDocumentPath(SIZE_CHECK_UID, SIZE_CHECK_ID);
  return firestoreDocumentSize(path, tripToFirestore(stored)) <= TRIP_DOCUMENT_MAX_BYTES;
}

function check(condition: boolean, where: string[], problem: string): asserts condition {
  if (!condition) {
    throw new BackupProblem(where, problem);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return allowed.some((choice) => choice === value);
}

/** An optional string field: undefined when absent or blank, else the string (or a problem). */
function optionalString(value: unknown, where: string[], problem: string): string | undefined {
  check(value === undefined || typeof value === 'string', where, problem);
  return value?.trim() ? value : undefined;
}

/** A real calendar date written yyyy-MM-dd (2026-02-30 is not). */
function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && fromIsoDate(value) !== null;
}

/** An ISO timestamp such as Date.toISOString() writes. */
function timestamp(value: unknown, where: string[], problem: string): string {
  check(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value) &&
      !Number.isNaN(Date.parse(value)),
    where,
    problem,
  );
  return value;
}

function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
