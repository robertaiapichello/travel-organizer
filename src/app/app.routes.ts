import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'trips' },
  { path: 'trips', loadChildren: () => import('./features/trips/trips.routes') },
  { path: '**', redirectTo: 'trips' },
];
