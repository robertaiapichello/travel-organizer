import type { AbstractControl, FormGroupDirective, NgForm } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';

function isInteracted(control: AbstractControl | null | undefined): boolean {
  return !!control && (control.touched || control.dirty);
}

/**
 * Shows a control's errors as soon as it is touched or dirty. Material's default
 * waits for blur or submit, which is too late when Save is disabled while the form
 * is invalid: the error message is the only visible reason for the disabled button.
 *
 * Provide it on a form component: `{ provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher }`.
 */
export class TouchedOrDirtyErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    return !!control?.invalid && (isInteracted(control) || !!form?.submitted);
  }
}

/**
 * Shows a control's errors only once it has been touched (it lost focus) or the form
 * was submitted, never while the user is still typing. For fields whose value is
 * expected to be invalid half-way through typing, such as a URL.
 */
export class TouchedErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    return !!control?.invalid && (control.touched || !!form?.submitted);
  }
}

/**
 * Shows a cross-field error, set by a validator on the form ROOT, on one specific
 * field. The field is in error when it is invalid itself, or when the root has
 * `groupError`; it becomes visible once that field or any of the `relatedPaths`
 * controls (paths from the root, e.g. "outbound.arrivalTime") has been touched or
 * edited (so changing the departure date can reveal an error on the return date).
 */
export class CrossFieldErrorStateMatcher implements ErrorStateMatcher {
  constructor(
    private readonly groupError: string,
    private readonly relatedPaths: readonly string[] = [],
  ) {}

  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    if (!control) {
      return false;
    }
    const root = control.root;
    const invalid = control.invalid || root.hasError(this.groupError);
    const interacted =
      isInteracted(control) ||
      this.relatedPaths.some((path) => isInteracted(root.get(path))) ||
      !!form?.submitted;
    return invalid && interacted;
  }
}
