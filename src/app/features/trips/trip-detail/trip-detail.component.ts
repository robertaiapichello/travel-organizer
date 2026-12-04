import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import {
  type EntryGroup,
  filterByDateRange,
  groupByMonth,
  groupByYear,
  queryWords,
  searchEntries,
  sortEntries,
} from '../../../core/models/entry-filters.util';
import { countStopovers } from '../../../core/models/trip-rules.util';
import type { Trip } from '../../../core/models/trip.model';
import { TripStore } from '../../../core/state/trip.store';
import { toIsoDate } from '../../../core/utils/iso-date.util';
import { storedChoice } from '../../../core/utils/stored-choice.util';
import {
  adultsLabel,
  COMMON_LABELS,
  DESTINATION_LABELS,
  ENTRY_BROWSE_LABELS,
  entryGroupHeading,
  filteredDestinationsLabel,
  PRICE_MODE_LABELS,
  TRIP_DETAIL_LABELS,
  TRIP_STATUS_LABELS,
  tripSummaryLabel,
} from '../../../shared/labels.constants';
import { EntryCardComponent, type PriceMode } from '../entry-card/entry-card.component';
import { TripActionsService } from '../trip-actions.service';

export type EntryGrouping = 'none' | 'month' | 'year';

/**
 * Accepted stored groupings. A value written by an older version (e.g. the removed
 * "day") is not listed, so it falls back to the default 'none'.
 */
export const ENTRY_GROUPINGS: readonly EntryGrouping[] = ['none', 'month', 'year'];

/**
 * localStorage key (see storedChoice) of the per-device grouping. The former view-mode
 * key ("trip-detail.view") is no longer read nor written: cards are the only view.
 */
export const ENTRY_GROUPING_KEY = 'trip-detail.grouping';

/** A group as shown: heading (absent without grouping) and its entries. */
interface ShownGroup extends EntryGroup {
  heading: string | null;
}

const dateOrNull = (date: Date | null) =>
  date && !Number.isNaN(date.getTime()) ? toIsoDate(date) : null;

@Component({
  selector: 'app-trip-detail-page',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    EntryCardComponent,
  ],
  templateUrl: './trip-detail.component.html',
  styleUrl: './trip-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailComponent {
  /** Route parameter, bound via withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly store = inject(TripStore);
  protected readonly actions = inject(TripActionsService);
  private readonly router = inject(Router);

  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly adultsLabel = adultsLabel;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly browseLabels = ENTRY_BROWSE_LABELS;
  protected readonly pageLabels = TRIP_DETAIL_LABELS;
  protected readonly priceLabels = PRICE_MODE_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly priceMode = signal<PriceMode>('total');

  /** Per-device preference. */
  protected readonly grouping = storedChoice<EntryGrouping>(
    ENTRY_GROUPING_KEY,
    ENTRY_GROUPINGS,
    'none',
  );

  /** Filters of this visit only (not persisted). */
  protected readonly query = signal('');
  protected readonly fromControl = new FormControl<Date | null>(null);
  protected readonly toControl = new FormControl<Date | null>(null);
  private readonly from = toSignal(this.fromControl.valueChanges, { initialValue: null });
  private readonly to = toSignal(this.toControl.valueChanges, { initialValue: null });

  protected readonly trip = computed(() => this.store.trips().find((t) => t.id === this.id()));

  private readonly allEntries = computed(() => this.trip()?.entries ?? []);

  /** "3 destinazioni · 2 scali": always the WHOLE trip, never the filtered destinations. */
  protected readonly tripSummary = computed(() => {
    const trip = this.trip();
    return trip ? tripSummaryLabel(trip.entries.length, countStopovers(trip)) : '';
  });

  protected readonly rangeActive = computed(() => !!this.from() || !!this.to());
  protected readonly filtersActive = computed(
    () => this.rangeActive() || queryWords(this.query()).length > 0,
  );

  /** Search AND date range. */
  private readonly filtered = computed(() =>
    filterByDateRange(
      searchEntries(this.allEntries(), this.query()),
      dateOrNull(this.from()),
      dateOrNull(this.to()),
    ),
  );

  protected readonly countLabel = computed(() =>
    filteredDestinationsLabel(this.filtered().length, this.allEntries().length),
  );

  /** The filtered entries, grouped (or one group without heading), chronologically. */
  protected readonly groups = computed<ShownGroup[]>(() => {
    const entries = this.filtered();
    if (!entries.length) {
      return [];
    }
    switch (this.grouping()) {
      case 'month':
        return withHeadings(groupByMonth(entries));
      case 'year':
        return withHeadings(groupByYear(entries));
      default:
        return [{ key: 'all', label: '', heading: null, entries: sortEntries(entries) }];
    }
  });

  constructor() {
    if (!this.store.loaded()) {
      void this.store.load();
    }
  }

  protected clearSearch(): void {
    this.query.set('');
  }

  protected resetRange(): void {
    this.fromControl.reset(null);
    this.toControl.reset(null);
  }

  protected resetFilters(): void {
    this.clearSearch();
    this.resetRange();
  }

  protected async deleteTrip(trip: Trip): Promise<void> {
    if (await this.actions.deleteTrip(trip)) {
      await this.router.navigate(['/trips']);
    }
  }
}

function withHeadings(groups: EntryGroup[]): ShownGroup[] {
  return groups.map((group) => ({
    ...group,
    heading: entryGroupHeading(group.label, group.entries.length),
  }));
}
