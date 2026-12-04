import type { Routes } from '@angular/router';
import { provideItalianDates } from '../../core/i18n/italian-dates';
import { APP_LABELS } from '../../shared/labels';
import { TripActions } from './trip-actions';

const tripsRoutes: Routes = [
  {
    path: '',
    // Route-level providers keep the datepicker code out of the initial bundle.
    providers: [provideItalianDates(), TripActions],
    children: [
      {
        path: '',
        title: APP_LABELS.tripListTitle,
        loadComponent: () => import('./trip-list/trip-list-page').then((m) => m.TripListPage),
      },
      {
        path: ':id',
        title: APP_LABELS.tripDetailTitle,
        loadComponent: () => import('./trip-detail/trip-detail-page').then((m) => m.TripDetailPage),
      },
    ],
  },
];

export default tripsRoutes;
