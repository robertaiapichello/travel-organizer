const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Formats a Date as an ISO calendar date (yyyy-MM-dd) using its LOCAL components (no UTC shift). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear().toString().padStart(4, '0');
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses an ISO calendar date (yyyy-MM-dd) into a local Date at midnight, or null if invalid. */
export function fromIsoDate(iso: string | undefined | null): Date | null {
  const match = iso ? ISO_DATE.exec(iso) : null;
  if (!match) {
    return null;
  }
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}
