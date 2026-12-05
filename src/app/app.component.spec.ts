import { type ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from './core/auth/fake-auth-sdk.fixture';
import { AuthService } from './core/auth/auth.service';
import { accountMenuLabel, APP_LABELS, AUTH_LABELS } from './shared/labels.constants';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let sdk: FakeAuthSdk;

  beforeEach(async () => {
    sdk = new FakeAuthSdk();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideFakeAuth(sdk),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    }).compileComponents();
    TestBed.inject(AuthService);
    fixture = TestBed.createComponent(AppComponent);
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const progress = () => el().querySelector('[role="progressbar"]');
  const accountButton = () =>
    el().querySelector<HTMLButtonElement>(
      `button[aria-label="${accountMenuLabel(TEST_USER.email)}"]`,
    );

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  }

  it('renders the toolbar with the app name', async () => {
    await settle();
    expect(el().querySelector('mat-toolbar')?.textContent).toContain(APP_LABELS.brand);
  });

  it('shows a loading state until the saved session is restored', async () => {
    await settle();
    expect(progress()?.getAttribute('aria-label')).toBe(AUTH_LABELS.checkingSession);

    sdk.restore(null);
    await settle();
    expect(progress()).toBeNull();
    expect(accountButton()).toBeNull();
  });

  it('shows the account menu only while signed in', async () => {
    sdk.restore(TEST_USER);
    await settle();
    expect(progress()).toBeNull();
    const [accountMenu] = await fixture.getDeferBlocks();
    await accountMenu.render(DeferBlockState.Complete);
    expect(accountButton()).not.toBeNull();

    await TestBed.inject(AuthService).logout();
    await settle();
    expect(accountButton()).toBeNull();
  });
});
