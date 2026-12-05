import type { Trip } from '../models/trip.model';

/** A trip as stored in Firestore: every Trip field except `id`, which is the document id. */
export type TripDocumentData = Record<string, unknown>;

/** Firestore's hard limit for one document: 1 MiB. */
export const FIRESTORE_MAX_DOCUMENT_BYTES = 1_048_576;
/** Trips larger than this are refused before saving, well before Firestore would reject them. */
export const TRIP_DOCUMENT_MAX_BYTES = 900_000;

/** Path segments of the user's trips collection: users/{uid}/trips. */
export function tripsCollectionPath(uid: string): [string, string, string] {
  return ['users', uid, 'trips'];
}

/** Path segments of a trip document: users/{uid}/trips/{tripId}. */
export function tripDocumentPath(uid: string, tripId: string): [string, string, string, string] {
  return [...tripsCollectionPath(uid), tripId];
}

/**
 * Trip -> Firestore document data. Firestore rejects `undefined`, so optional fields that
 * are not set (return leg, notes, link…) are left out, at any depth. Dates stay ISO
 * strings (no Firestore Timestamps). The id is the document id, not a field.
 */
export function tripToFirestore(trip: Trip): TripDocumentData {
  const data: Partial<Trip> = { ...trip };
  delete data.id;
  return stripUndefined(data) as TripDocumentData;
}

/**
 * Firestore document -> Trip. Fields left out by tripToFirestore stay absent (read as
 * undefined); a document without entries gets an empty list.
 */
export function tripFromFirestore(id: string, data: TripDocumentData): Trip {
  const entries = Array.isArray(data['entries']) ? data['entries'] : [];
  return { ...(data as Omit<Trip, 'id'>), entries, id };
}

/** Removes `undefined` object properties and array items, recursively. */
export function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map(stripUndefined);
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, stripUndefined(item)]),
    );
  }
  return value;
}

/**
 * Storage size of a document as Firestore computes it
 * (https://firebase.google.com/docs/firestore/storage-size): the document name (each
 * collection and document id of the path, as strings, + 16), the fields and 32 bytes of
 * overhead. Strings count their UTF-8 bytes + 1, numbers 8, booleans and null 1; a map
 * counts its keys and values, an array its values.
 */
export function firestoreDocumentSize(path: readonly string[], data: TripDocumentData): number {
  const nameSize = path.reduce((sum, segment) => sum + stringSize(segment), 16);
  return nameSize + valueSize(data) + 32;
}

function valueSize(value: unknown): number {
  if (typeof value === 'string') {
    return stringSize(value);
  }
  if (typeof value === 'number') {
    return 8;
  }
  if (typeof value === 'boolean' || value === null) {
    return 1;
  }
  if (Array.isArray(value)) {
    return value.reduce((sum: number, item) => sum + valueSize(item), 0);
  }
  if (isPlainObject(value)) {
    return Object.entries(value).reduce(
      (sum, [key, item]) => sum + stringSize(key) + valueSize(item),
      0,
    );
  }
  // undefined is stripped before saving; anything else is not part of the trip model.
  return 0;
}

const encoder = new TextEncoder();

function stringSize(value: string): number {
  return encoder.encode(value).length + 1;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
