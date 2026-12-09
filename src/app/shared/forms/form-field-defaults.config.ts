import type { Provider } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';

/**
 * Outlined form fields (hairline, 8px radius: see src/theme/_material.scss) instead of
 * Material's filled ones. Provided by the lazy login page and trips routes (their
 * dialogs open with the route injector), not in app.config.ts: importing the form
 * field there would add ~115 kB to the initial bundle.
 */
export function provideFormFieldDefaults(): Provider {
  return { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } };
}
