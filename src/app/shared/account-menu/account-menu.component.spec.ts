import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { AuthService } from '../../core/auth/auth.service';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from '../../core/auth/fake-auth-sdk.fixture';
import { accountMenuLabel, AUTH_LABELS } from '../labels.constants';
import { AccountMenuComponent } from './account-menu.component';

describe('AccountMenuComponent', () => {
  let fixture: ComponentFixture<AccountMenuComponent>;
  let sdk: FakeAuthSdk;

  beforeEach(() => {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({
      imports: [AccountMenuComponent],
      providers: [
        provideFakeAuth(sdk),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    TestBed.inject(AuthService);
    sdk.restore(TEST_USER);
    fixture = TestBed.createComponent(AccountMenuComponent);
    fixture.componentRef.setInput('email', TEST_USER.email);
    fixture.detectChanges();
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  const trigger = () => (fixture.nativeElement as HTMLElement).querySelector('button')!;
  const items = () => [...document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]')];

  async function open(): Promise<void> {
    trigger().click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('names the signed-in email on the button', () => {
    expect(trigger().getAttribute('aria-label')).toBe(accountMenuLabel(TEST_USER.email));
  });

  it('shows the email and "Esci"', async () => {
    await open();
    expect(items().map((item) => item.textContent?.trim())).toEqual([
      expect.stringContaining(TEST_USER.email!),
      expect.stringContaining(AUTH_LABELS.logout),
    ]);
    expect(items()[0].disabled).toBe(true);
  });

  it('signs out on "Esci"', async () => {
    const signOut = vi.spyOn(sdk, 'signOut');
    await open();

    items()[1].click();
    await fixture.whenStable();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(AuthService).status()).toBe('signedOut');
  });

  it('reports a failed sign-out', async () => {
    vi.spyOn(sdk, 'signOut').mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();

    items()[1].click();
    await vi.waitFor(() =>
      expect(document.querySelector('mat-snack-bar-container')?.textContent).toContain(
        AUTH_LABELS.logoutFailed,
      ),
    );
    expect(TestBed.inject(AuthService).status()).toBe('signedIn');
  });
});
