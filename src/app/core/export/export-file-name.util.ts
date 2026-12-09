import { EXPORT_DOCUMENT_LABELS } from '../../shared/labels.constants';
import type { Trip } from '../models/trip.model';

/** Kinds of exported file. */
export type ExportFormat = 'pdf' | 'docx' | 'json';

export const EXPORT_MIME_TYPES: Record<ExportFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  json: 'application/json',
};

const FILE_PREFIX = 'travel-organizer';
const MAX_SLUG_LENGTH = 60;

/**
 * A safe file name part: accents removed ("è" -> "e"), lower case, every run of other
 * characters (spaces, slashes, punctuation, emoji) turned into one hyphen, no leading
 * or trailing hyphen, at most 60 characters. Falls back to "viaggio" when nothing is left.
 */
export function slugify(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, '');
  return slug || EXPORT_DOCUMENT_LABELS.fallbackSlug;
}

/** The trip's slug for one trip, "viaggi" for several (or none). */
export function tripsFileSlug(trips: readonly Pick<Trip, 'name'>[]): string {
  return trips.length === 1 ? slugify(trips[0].name) : EXPORT_DOCUMENT_LABELS.severalTripsSlug;
}

/** "travel-organizer_lisbona_2026-12-09.pdf". `date` is yyyy-MM-dd. */
export function exportFileName(slug: string, date: string, format: ExportFormat): string {
  return `${FILE_PREFIX}_${slug}_${date}.${format}`;
}
