import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from './fake-auth-sdk.fixture';
import { AuthService } from './auth.service';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class PageStubComponent {}

describe('auth guards', () => {
  let sdk: FakeAuthSdk;
  let router: Router;

  function setup(): void {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(sdk),
        provideRouter([
          { path: 'login', canActivate: [guestGuard], component: PageStubComponent },
          {
            path: '',
            canActivate: [authGuard],
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'trips' },
              { path: 'trips', component: PageStubComponent },
              { path: 'trips/:id', component: PageStubComponent },
            ],
          },
        ]),
      ],
    });
    TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  }

  it('waits for the saved session before deciding, then lets a signed-in user in', async () => {
    setup();
    let settled = false;
    const navigation = router.navigateByUrl('/trips/abc').then(() => (settled = true));
    await new Promise((resolve) => setTimeout(resolve));

    expect(settled).toBe(false);
    expect(router.url).toBe('/');

    sdk.restore(TEST_USER);
    await navigation;
    expect(router.url).toBe('/trips/abc');
  });

  it('sends a signed-out user to the login page with the requested URL', async () => {
    setup();
    sdk.restore(null);

    await router.navigateByUrl('/trips/abc');

    expect(router.url).toBe('/login?returnUrl=%2Ftrips%2Fabc');
  });

  it('omits the returnUrl for the default page', async () => {
    setup();
    sdk.restore(null);

    await router.navigateByUrl('/');
    expect(router.url).toBe('/login');

    await router.navigateByUrl('/trips');
    expect(router.url).toBe('/login');
  });

  it('sends a signed-in user away from the login page', async () => {
    setup();
    sdk.restore(TEST_USER);

    await router.navigateByUrl('/login');

    expect(router.url).toBe('/trips');
  });

  it('shows the login page to a signed-out user', async () => {
    setup();
    sdk.restore(null);

    await router.navigateByUrl('/login?returnUrl=%2Ftrips%2Fabc');

    expect(router.url).toBe('/login?returnUrl=%2Ftrips%2Fabc');
  });
});
