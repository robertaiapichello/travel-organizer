import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { DEFAULT_AUTHENTICATED_URL } from './return-url.util';

export const LOGIN_PATH = 'login';

/**
 * Lets signed-in users through; sends everyone else to the login page, with the
 * requested page as `returnUrl`. It waits for the persisted session to be restored
 * first (the app shows a loading state meanwhile), so a signed-in user never sees the
 * login page flash.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  if ((await inject(AuthService).whenResolved()) === 'signedIn') {
    return true;
  }
  const returnUrl =
    state.url === '/' || state.url === DEFAULT_AUTHENTICATED_URL ? undefined : state.url;
  return router.createUrlTree(['/', LOGIN_PATH], { queryParams: { returnUrl } });
};

/** The login page is for signed-out users only: signed-in users go to the trip list. */
export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(AuthService).whenResolved()) === 'signedIn'
    ? router.parseUrl(DEFAULT_AUTHENTICATED_URL)
    : true;
};
