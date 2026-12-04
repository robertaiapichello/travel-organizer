import { effect, signal, type WritableSignal } from '@angular/core';

/*
 * Per-device UI preferences (view mode, grouping, filters) kept in localStorage.
 * Storage may be unavailable (private mode, disabled cookies, quota): every access is
 * guarded and falls back to the default, so a preference can never break a page.
 */

/** Prefix of every key, so the app's entries are easy to tell apart. */
export const STORAGE_PREFIX = 'travel-organizer.';

/** The stored value of `key` if it is one of `allowed`, else `fallback`. */
export function readStoredChoice<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  try {
    const value = localStorage.getItem(STORAGE_PREFIX + key);
    return allowed.find((choice) => choice === value) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Stores `value` under `key`; silently does nothing when storage is unavailable. */
export function writeStoredChoice(key: string, value: string): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch {
    // Not persisted: the choice still applies for this visit.
  }
}

/**
 * A signal initialised from storage and written back on every change. Must be created
 * in an injection context (e.g. a component field initialiser).
 */
export function storedChoice<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): WritableSignal<T> {
  const choice = signal(readStoredChoice(key, allowed, fallback));
  effect(() => writeStoredChoice(key, choice()));
  return choice;
}
