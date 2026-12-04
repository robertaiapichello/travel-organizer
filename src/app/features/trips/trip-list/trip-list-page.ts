import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { countDestinations } from '../../../core/models/trip-rules';
import { TripStore } from '../../../core/state/trip.store';
import { adultsLabel, TRIP_STATUS_LABELS } from '../../../shared/labels';
import { TripActions } from '../trip-actions';

@Component({
  selector: 'app-trip-list-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  templateUrl: './trip-list-page.html',
  styleUrl: './trip-list-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripListPage {
  protected readonly store = inject(TripStore);
  protected readonly actions = inject(TripActions);

  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly adultsLabel = adultsLabel;

  protected readonly cards = computed(() =>
    this.store.trips().map((trip) => ({ trip, destinations: countDestinations(trip.entries) })),
  );

  constructor() {
    if (!this.store.loaded()) {
      void this.store.load();
    }
  }
}
