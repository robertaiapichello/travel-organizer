import type { Routes } from '@angular/router';
import { authGuard, guestGuard, LOGIN_PATH } from './core/auth/auth.guard';
import { APP_LABELS } from './shared/labels.constants';

export const routes: Routes = [
  {
    path: LOGIN_PATH,
    title: APP_LABELS.loginTitle,
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    // Every other page requires a signed-in user.
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'trips' },
      { path: 'trips', loadChildren: () => import('./features/trips/trips.routes') },
    ],
  },
  { path: '**', redirectTo: 'trips' },
];
