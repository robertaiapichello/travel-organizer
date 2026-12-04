import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import type { Trip } from '../../../core/models/trip.model';
import { TripStore } from '../../../core/state/trip.store';
import { adultsLabel, DESTINATION_LABELS, TRIP_STATUS_LABELS } from '../../../shared/labels';
import { EntryCard, type PriceMode } from '../entry-card/entry-card';
import { TripActions } from '../trip-actions';

@Component({
  selector: 'app-trip-detail-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatIconModule,
    MatProgressBarModule,
    EntryCard,
  ],
  templateUrl: './trip-detail-page.html',
  styleUrl: './trip-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailPage {
  /** Route parameter, bound via withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly store = inject(TripStore);
  protected readonly actions = inject(TripActions);
  private readonly router = inject(Router);

  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly adultsLabel = adultsLabel;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly priceMode = signal<PriceMode>('total');

  protected readonly trip = computed(() => this.store.trips().find((t) => t.id === this.id()));

  /** Entries in chronological order of departure. */
  protected readonly entries = computed(() =>
    [...(this.trip()?.entries ?? [])].sort((a, b) =>
      a.departureDate.localeCompare(b.departureDate),
    ),
  );

  constructor() {
    if (!this.store.loaded()) {
      void this.store.load();
    }
  }

  protected async deleteTrip(trip: Trip): Promise<void> {
    if (await this.actions.deleteTrip(trip)) {
      await this.router.navigate(['/trips']);
    }
  }
}
