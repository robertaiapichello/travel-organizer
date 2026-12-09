import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { loginErrorMessage, passwordResetErrorMessage } from '../../core/auth/auth-errors.util';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/return-url.util';
import {
  TouchedErrorStateMatcher,
  TouchedOrDirtyErrorStateMatcher,
} from '../../shared/forms/error-state.util';
import { LOGIN_LABELS } from '../../shared/labels.constants';
import { provideFormFieldDefaults } from '../../shared/forms/form-field-defaults.config';

/**
 * Email and password sign-in. There is no sign-up: the only account is created in the
 * Firebase console. After signing in, opens `returnUrl` (the page that was requested,
 * set by authGuard) or the trip list.
 */
@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  providers: [
    { provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher },
    provideFormFieldDefaults(),
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Query parameter, bound by the router (withComponentInputBinding). */
  readonly returnUrl = input<string>();

  protected readonly labels = LOGIN_LABELS;
  /** An email is invalid while it is being typed: show its error only after blur. */
  protected readonly emailErrorMatcher = new TouchedErrorStateMatcher();

  protected readonly form = this.fb.group({
    email: this.fb.control('', [Validators.required, Validators.email]),
    password: this.fb.control('', [Validators.required]),
  });

  protected readonly passwordVisible = signal(false);
  protected readonly submitting = signal(false);
  protected readonly sendingReset = signal(false);
  /** Failure of the last sign-in or reset request. */
  protected readonly error = signal<string | null>(null);
  /** Confirmation of a reset request. */
  protected readonly notice = signal<string | null>(null);

  private readonly invalid = toSignal(this.form.statusChanges.pipe(map(() => this.form.invalid)), {
    initialValue: this.form.invalid,
  });
  protected readonly submitDisabled = computed(() => this.invalid() || this.submitting());

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected async submit(): Promise<void> {
    // Guards implicit submission (Enter) too.
    if (this.submitting()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.error.set(null);
    this.notice.set(null);
    this.submitting.set(true);
    try {
      await this.auth.login(email, password);
    } catch (e) {
      this.error.set(loginErrorMessage(e));
      this.submitting.set(false);
      return;
    }
    await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
  }

  protected async sendPasswordReset(): Promise<void> {
    if (this.sendingReset()) {
      return;
    }
    const email = this.form.controls.email;
    this.notice.set(null);
    if (email.invalid) {
      email.markAsTouched();
      this.error.set(LOGIN_LABELS.resetNeedsEmail);
      return;
    }
    this.error.set(null);
    this.sendingReset.set(true);
    try {
      await this.auth.sendPasswordReset(email.value);
      this.notice.set(LOGIN_LABELS.resetSent);
    } catch (e) {
      const message = passwordResetErrorMessage(e);
      if (message) {
        this.error.set(message);
      } else {
        this.notice.set(LOGIN_LABELS.resetSent);
      }
    } finally {
      this.sendingReset.set(false);
    }
  }
}
