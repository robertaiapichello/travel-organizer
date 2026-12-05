import { ComponentRef } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  authError,
  FakeAuthSdk,
  provideFakeAuth,
  TEST_USER,
} from '../../core/auth/fake-auth-sdk.fixture';
import { LOGIN_LABELS } from '../../shared/labels.constants';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let sdk: FakeAuthSdk;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  function setup(returnUrl?: string): void {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideFakeAuth(sdk),
        provideRouter([]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    TestBed.inject(AuthService);
    sdk.restore(null);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginComponent);
    if (returnUrl !== undefined) {
      (fixture.componentRef as ComponentRef<LoginComponent>).setInput('returnUrl', returnUrl);
    }
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const submitButton = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const forgotButton = () => el().querySelector<HTMLButtonElement>('button.forgot')!;
  const passwordInput = () => el().querySelector<HTMLInputElement>('[formcontrolname="password"]')!;
  const toggleButton = () => el().querySelector<HTMLButtonElement>('button[matsuffix]')!;
  const errors = () => [...el().querySelectorAll('mat-error')].map((e) => e.textContent?.trim());
  const alert = () => el().querySelector('[role="alert"]')?.textContent?.trim();
  const status = () => el().querySelector('[role="status"]')?.textContent?.trim();

  function type(name: string, value: string, blur = false): void {
    const input = el().querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    if (blur) {
      input.dispatchEvent(new Event('blur'));
    }
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  }

  function fillValid(password = 'secret'): void {
    type('email', TEST_USER.email!);
    type('password', password);
  }

  it('shows the heading and disables Accedi until the form is valid', () => {
    setup();
    expect(el().querySelector('h1')?.textContent).toBe(LOGIN_LABELS.title);
    expect(submitButton().disabled).toBe(true);

    type('email', 'non-una-email');
    type('password', 'secret');
    expect(submitButton().disabled).toBe(true);

    type('email', TEST_USER.email!);
    expect(submitButton().disabled).toBe(false);
  });

  it('shows field errors as in the other forms (email only after leaving the field)', () => {
    setup();
    type('email', 'anna');
    expect(errors()).toEqual([]);

    type('email', 'anna', true);
    expect(errors()).toEqual([LOGIN_LABELS.emailInvalid]);

    type('password', 'x');
    type('password', '');
    expect(errors()).toEqual([LOGIN_LABELS.emailInvalid, LOGIN_LABELS.passwordRequired]);
  });

  it('shows and hides the password', () => {
    setup();
    expect(passwordInput().type).toBe('password');
    expect(toggleButton().getAttribute('aria-label')).toBe(LOGIN_LABELS.showPassword);
    expect(toggleButton().getAttribute('aria-pressed')).toBe('false');

    toggleButton().click();
    fixture.detectChanges();
    expect(passwordInput().type).toBe('text');
    expect(toggleButton().getAttribute('aria-label')).toBe(LOGIN_LABELS.hidePassword);
    expect(toggleButton().getAttribute('aria-pressed')).toBe('true');
  });

  it('disables Accedi while signing in, then opens the requested page', async () => {
    setup('/trips/abc');
    let finish!: () => void;
    const signIn = vi.spyOn(sdk, 'signIn').mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(TEST_USER);
        }),
    );
    fillValid();

    submitButton().click();
    fixture.detectChanges();
    expect(signIn).toHaveBeenCalledWith(TEST_USER.email, 'secret');
    expect(submitButton().disabled).toBe(true);

    // A second submit while signing in is ignored.
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(signIn).toHaveBeenCalledTimes(1);

    finish();
    await settle();
    expect(navigateByUrl).toHaveBeenCalledWith('/trips/abc');
  });

  it('opens the trip list when no (or an external) page was requested', async () => {
    setup('https://evil.example');
    fillValid();

    submitButton().click();
    await settle();

    expect(navigateByUrl).toHaveBeenCalledWith('/trips');
  });

  it('shows the mapped error and re-enables Accedi when signing in fails', async () => {
    setup();
    fillValid('wrong');

    submitButton().click();
    await settle();

    expect(alert()).toBe(LOGIN_LABELS.wrongCredentials);
    expect(submitButton().disabled).toBe(false);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the network error', async () => {
    setup();
    vi.spyOn(sdk, 'signIn').mockRejectedValue(authError('auth/network-request-failed'));
    fillValid();

    submitButton().click();
    await settle();

    expect(alert()).toBe(LOGIN_LABELS.networkError);
  });

  it('does not sign in an invalid form on implicit submission (Enter)', () => {
    setup();
    const signIn = vi.spyOn(sdk, 'signIn');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(signIn).not.toHaveBeenCalled();
    expect(errors()).toEqual([LOGIN_LABELS.emailRequired, LOGIN_LABELS.passwordRequired]);
  });

  describe('Password dimenticata?', () => {
    it('asks for the email first', async () => {
      setup();
      const send = vi.spyOn(sdk, 'sendPasswordResetEmail');

      forgotButton().click();
      await settle();

      expect(send).not.toHaveBeenCalled();
      expect(alert()).toBe(LOGIN_LABELS.resetNeedsEmail);
      expect(errors()).toEqual([LOGIN_LABELS.emailRequired]);
    });

    it('sends the reset email and shows the generic confirmation', async () => {
      setup();
      const send = vi.spyOn(sdk, 'sendPasswordResetEmail');
      type('email', TEST_USER.email!);

      forgotButton().click();
      await settle();

      expect(send).toHaveBeenCalledWith(TEST_USER.email);
      expect(status()).toBe(LOGIN_LABELS.resetSent);
      expect(alert()).toBeUndefined();
    });

    it('shows the same confirmation for an unknown account', async () => {
      setup();
      vi.spyOn(sdk, 'sendPasswordResetEmail').mockRejectedValue(authError('auth/user-not-found'));
      type('email', 'nessuno@example.com');

      forgotButton().click();
      await settle();

      expect(status()).toBe(LOGIN_LABELS.resetSent);
      expect(alert()).toBeUndefined();
    });

    it('reports a network error', async () => {
      setup();
      vi.spyOn(sdk, 'sendPasswordResetEmail').mockRejectedValue(
        authError('auth/network-request-failed'),
      );
      type('email', TEST_USER.email!);

      forgotButton().click();
      await settle();

      expect(alert()).toBe(LOGIN_LABELS.networkError);
      expect(status()).toBeUndefined();
    });
  });
});
