import { DOCUMENT, inject, InjectionToken } from '@angular/core';

/** Reloads the page; a token so tests can replace it (location.reload is not mockable). */
export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE', {
  providedIn: 'root',
  factory: () => {
    const document = inject(DOCUMENT);
    return () => document.location.reload();
  },
});
