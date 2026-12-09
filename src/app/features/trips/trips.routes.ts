import { inject, provideEnvironmentInitializer } from '@angular/core';
import type { Routes } from '@angular/router';
import { provideItalianDates } from '../../core/i18n/italian-dates.config';
import { ForegroundRefreshService } from '../../core/state/foreground-refresh.service';
import { APP_LABELS } from '../../shared/labels.constants';
import { TripActionsService } from './trip-actions.service';
import { provideFormFieldDefaults } from '../../shared/forms/form-field-defaults.config';
import { TripExportService } from './export/trip-export.service';

const tripsRoutes: Routes = [
  {
    path: '',
    // Route-level providers keep the datepicker code out of the initial bundle.
    providers: [
      provideItalianDates(),
      provideFormFieldDefaults(),
      TripActionsService,
      TripExportService,
      // Reload the trips when the app returns to the foreground (at most every 30 s).
      // Started with the trips feature, after login, so it stays out of the initial bundle.
      provideEnvironmentInitializer(() => inject(ForegroundRefreshService).start()),
    ],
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
