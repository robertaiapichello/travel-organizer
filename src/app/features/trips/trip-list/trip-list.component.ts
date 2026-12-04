import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { type MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import {
  DEFAULT_TRIP_STATUS_FILTER,
  filterTrips,
  TRIP_STATUS_FILTERS,
  type TripStatusFilter,
} from '../../../core/models/trip-filters.util';
import { countStopovers } from '../../../core/models/trip-rules.util';
import { TripStore } from '../../../core/state/trip.store';
import { storedChoice } from '../../../core/utils/stored-choice.util';
import {
  adultsLabel,
  COMMON_LABELS,
  deleteTripLabel,
  editTripLabel,
  TRIP_LIST_LABELS,
  TRIP_STATUS_FILTER_LABELS,
  TRIP_STATUS_LABELS,
  tripSummaryLabel,
} from '../../../shared/labels.constants';
import { TripActionsService } from '../trip-actions.service';

/** localStorage key (see storedChoice) of the status filter. */
export const TRIP_LIST_STATUS_KEY = 'trip-list.status';

@Component({
  selector: 'app-trip-list-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  templateUrl: './trip-list.component.html',
  styleUrl: './trip-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripListComponent {
  protected readonly store = inject(TripStore);
  protected readonly actions = inject(TripActionsService);

  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly adultsLabel = adultsLabel;
  protected readonly labels = TRIP_LIST_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly editTripLabel = editTripLabel;
  protected readonly deleteTripLabel = deleteTripLabel;
  protected readonly statusFilters = TRIP_STATUS_FILTERS;
  protected readonly statusFilterLabels = TRIP_STATUS_FILTER_LABELS;

  /** Persisted per device; archived trips are hidden by default. */
  protected readonly statusFilter = storedChoice<TripStatusFilter>(
    TRIP_LIST_STATUS_KEY,
    TRIP_STATUS_FILTERS,
    DEFAULT_TRIP_STATUS_FILTER,
  );
  /** Not persisted. */
  protected readonly query = signal('');

  protected readonly cards = computed(() =>
    filterTrips(this.store.trips(), this.statusFilter(), this.query()).map((trip) => ({
      trip,
      // Every entry is a "destinazione" in the UI, so the count matches the detail page list.
      summary: tripSummaryLabel(trip.entries.length, countStopovers(trip)),
    })),
  );

  protected onStatusChange(event: MatChipListboxChange): void {
    // The selected chip is not deselectable, but never leave the filter empty.
    if (event.value) {
      this.statusFilter.set(event.value as TripStatusFilter);
    }
  }

  protected showAll(): void {
    this.query.set('');
    this.statusFilter.set('all');
  }

  constructor() {
    if (!this.store.loaded()) {
      void this.store.load();
    }
  }
}
