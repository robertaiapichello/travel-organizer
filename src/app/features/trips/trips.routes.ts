import type { Routes } from '@angular/router';
import { provideItalianDates } from '../../core/i18n/italian-dates';
import { TripActions } from './trip-actions';

const tripsRoutes: Routes = [
  {
    path: '',
    // Route-level providers keep the datepicker code out of the initial bundle.
    providers: [provideItalianDates(), TripActions],
    children: [
      {
        path: '',
        title: 'Viaggi · Travel Organizer',
        loadComponent: () => import('./trip-list/trip-list-page').then((m) => m.TripListPage),
      },
      {
        path: ':id',
        title: 'Dettaglio viaggio · Travel Organizer',
        loadComponent: () => import('./trip-detail/trip-detail-page').then((m) => m.TripDetailPage),
      },
    ],
  },
];

export default tripsRoutes;
