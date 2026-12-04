import type { Routes } from '@angular/router';
import { provideItalianDates } from '../../core/i18n/italian-dates.config';
import { APP_LABELS } from '../../shared/labels.constants';
import { TripActionsService } from './trip-actions.service';

const tripsRoutes: Routes = [
  {
    path: '',
    // Route-level providers keep the datepicker code out of the initial bundle.
    providers: [provideItalianDates(), TripActionsService],
    children: [
      {
        path: '',
        title: APP_LABELS.tripListTitle,
        loadComponent: () =>
          import('./trip-list/trip-list.component').then((m) => m.TripListComponent),
      },
      {
        path: ':id',
        title: APP_LABELS.tripDetailTitle,
        loadComponent: () =>
          import('./trip-detail/trip-detail.component').then((m) => m.TripDetailComponent),
      },
    ],
  },
];

export default tripsRoutes;
