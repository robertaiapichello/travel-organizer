import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import type { Airport } from '../../core/models/airport.model';
import { toIsoDate } from '../../core/utils/iso-date.util';

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

/** Like Validators.required, but also rejects whitespace-only strings. */
export function requiredTrimmed(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return isEmpty(value) || (typeof value === 'string' && !value.trim()) ? { required: true } : null;
}

/** Fails with `{ integer: true }` when a non-empty value is not an integer. */
export function integerValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return isEmpty(value) || Number.isInteger(value) ? null : { integer: true };
}

/** Fails with `{ url: true }` when a non-empty value is not an absolute http(s) URL. */
export function httpUrlValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  if (isEmpty(value) || (typeof value === 'string' && !value.trim())) {
    return null;
  }
  try {
    const url = new URL(String(value).trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? null : { url: true };
  } catch {
    return { url: true };
  }
}

/**
 * Group validator: fails with `{ dateRange: true }` when the end date control is
 * before the start date control. Missing or invalid dates are left to other validators.
 * Only calendar days are compared, the time of day is ignored.
 */
export function dateRangeValidator(startKey: string, endKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const start: unknown = group.get(startKey)?.value;
    const end: unknown = group.get(endKey)?.value;
    if (!isValidDate(start) || !isValidDate(end)) {
      return null;
    }
    return toIsoDate(end) < toIsoDate(start) ? { dateRange: true } : null;
  };
}

function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function isAirport(value: unknown): value is Airport {
  return typeof value === 'object' && value !== null && typeof (value as Airport).iata === 'string';
}

/**
 * For airport autocomplete controls: fails with `{ airport: true }` when the value is
 * typed text instead of an Airport picked from the list. Empty values are left to
 * Validators.required.
 */
export function airportSelectedValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return isEmpty(value) || isAirport(value) ? null : { airport: true };
}

/**
 * Group validator: fails with `{ sameAirport: true }` when both controls hold the same
 * airport (same IATA code).
 */
export function differentAirportsValidator(firstKey: string, secondKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const first: unknown = group.get(firstKey)?.value;
    const second: unknown = group.get(secondKey)?.value;
    return isAirport(first) && isAirport(second) && first.iata === second.iata
      ? { sameAirport: true }
      : null;
  };
}
