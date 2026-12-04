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
import type { Sort } from '@angular/material/sort';
import { Router, RouterLink } from '@angular/router';
import {
  type EntryGroup,
  filterByDateRange,
  groupByDay,
  groupByMonth,
  queryWords,
  searchEntries,
  sortEntries,
} from '../../../core/models/entry-filters';
import type { Trip } from '../../../core/models/trip.model';
import { TripStore } from '../../../core/state/trip.store';
import { toIsoDate } from '../../../core/utils/iso-date';
import { storedChoice } from '../../../core/utils/stored-choice';
import {
  adultsLabel,
  DESTINATION_LABELS,
  ENTRY_BROWSE_LABELS,
  entryGroupHeading,
  filteredDestinationsLabel,
  TRIP_STATUS_LABELS,
} from '../../../shared/labels';
import { EntryCard, type PriceMode } from '../entry-card/entry-card';
import { EntryTable, NO_SORT } from '../entry-table/entry-table';
import { TripActions } from '../trip-actions';

export type EntryView = 'cards' | 'table';
export type EntryGrouping = 'none' | 'month' | 'day';

export const ENTRY_VIEWS: readonly EntryView[] = ['cards', 'table'];
export const ENTRY_GROUPINGS: readonly EntryGrouping[] = ['none', 'month', 'day'];

/** localStorage keys (see storedChoice) of the per-device browse preferences. */
export const ENTRY_VIEW_KEY = 'trip-detail.view';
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
    EntryCard,
    EntryTable,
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
  protected readonly browseLabels = ENTRY_BROWSE_LABELS;
  protected readonly priceMode = signal<PriceMode>('total');

  /** Per-device preferences. */
  protected readonly view = storedChoice<EntryView>(ENTRY_VIEW_KEY, ENTRY_VIEWS, 'cards');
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
  /** Table sort, shared by the tables of all groups. */
  protected readonly sort = signal<Sort>(NO_SORT);

  protected readonly trip = computed(() => this.store.trips().find((t) => t.id === this.id()));

  private readonly allEntries = computed(() => this.trip()?.entries ?? []);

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
      case 'day':
        return withHeadings(groupByDay(entries));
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
