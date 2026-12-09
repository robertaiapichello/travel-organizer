import { type ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from './core/auth/fake-auth-sdk.fixture';
import { AuthService } from './core/auth/auth.service';
import { THEME_ATTRIBUTE, THEME_STORAGE_KEY } from './core/theme/theme.constants';
import {
  accountMenuLabel,
  APP_LABELS,
  AUTH_LABELS,
  themeToggleLabel,
} from './shared/labels.constants';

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

  describe('theme toggle', () => {
    afterEach(() => {
      localStorage.removeItem(THEME_STORAGE_KEY);
      document.documentElement.removeAttribute(THEME_ATTRIBUTE);
    });

    const toggle = () => el().querySelector<HTMLButtonElement>('button[data-action="theme"]')!;
    const icon = () => toggle().querySelector('mat-icon')?.textContent?.trim();

    it('cycles auto → light → dark → auto, saying the current mode and the next one', async () => {
      await settle();
      expect(toggle().getAttribute('aria-label')).toBe(themeToggleLabel('auto', 'light'));
      expect(icon()).toBe('brightness_auto');

      const seen: (string | null)[] = [];
      for (let i = 0; i < 3; i++) {
        toggle().click();
        await settle();
        seen.push(document.documentElement.getAttribute(THEME_ATTRIBUTE));
      }
      expect(seen).toEqual(['light', 'dark', null]);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('auto');
    });

    it('shows the forced theme it would leave', async () => {
      await settle();
      toggle().click();
      await settle();
      expect(toggle().getAttribute('aria-label')).toBe(themeToggleLabel('light', 'dark'));
      expect(icon()).toBe('light_mode');
    });

    it('is available signed out too (login page)', async () => {
      sdk.restore(null);
      await settle();
      expect(toggle()).not.toBeNull();
    });
  });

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
