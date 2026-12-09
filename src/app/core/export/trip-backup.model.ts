import type { Trip, TripDraft, TripEntryDraft } from '../models/trip.model';

/** `app` field of every backup file. */
export const BACKUP_APP = 'travel-organizer';

/** Current backup format. Files of a later version are refused. */
export const BACKUP_VERSION = 1;

/**
 * A JSON backup: ALWAYS the complete trips (every destination), whatever filter or
 * grouping the user sees, because it is the restore format.
 */
export interface TripBackup {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  /** ISO timestamp. */
  exportedAt: string;
  trips: Trip[];
}

/**
 * A trip read from a backup, validated, without the fields the store assigns on
 * import: new trip and destination ids, fresh createdAt / updatedAt.
 */
export interface TripImport {
  trip: TripDraft;
  entries: TripEntryDraft[];
}

/** Outcome of reading a backup file: every trip valid, or the first problem found. */
export type BackupParseResult =
  { ok: true; exportedAt: string; trips: TripImport[] } | { ok: false; error: string };
