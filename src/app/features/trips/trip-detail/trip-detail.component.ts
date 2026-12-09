import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import {
  DEFAULT_ENTRY_GROUPING,
  type EntryFilters,
  type EntryGroup,
  type EntryGrouping,
  ENTRY_GROUPING_KEY,
  ENTRY_GROUPINGS,
  filterEntries,
  groupEntries,
  hasActiveEntryFilters,
  queryWords,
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
  EXPORT_LABELS,
  filteredDestinationsLabel,
  filteredExportHint,
  PRICE_MODE_LABELS,
  TRIP_DETAIL_LABELS,
  tripSummaryLabel,
} from '../../../shared/labels.constants';
import { STATUS_TAGS } from '../../../shared/tags/status-tag.util';
import { TagComponent } from '../../../shared/tags/tag.component';
import { EntryCardComponent, type PriceMode } from '../entry-card/entry-card.component';
import { TripActionsService } from '../trip-actions.service';
import { TripExportService } from '../export/trip-export.service';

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
    TagComponent,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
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
  protected readonly exporter = inject(TripExportService);
  private readonly router = inject(Router);

  protected readonly statusTags = STATUS_TAGS;
  protected readonly adultsLabel = adultsLabel;
  protected readonly destinationLabels = DESTINATION_LABELS;
  protected readonly browseLabels = ENTRY_BROWSE_LABELS;
  protected readonly pageLabels = TRIP_DETAIL_LABELS;
  protected readonly priceLabels = PRICE_MODE_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly exportLabels = EXPORT_LABELS;
  protected readonly priceMode = signal<PriceMode>('total');

  /** Per-device preference. */
  protected readonly grouping = storedChoice<EntryGrouping>(
    ENTRY_GROUPING_KEY,
    ENTRY_GROUPINGS,
    DEFAULT_ENTRY_GROUPING,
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

  /** The page's filters, dates as ISO strings (null when empty or invalid). */
  protected readonly entryFilters = computed<EntryFilters>(() => ({
    query: this.query(),
    from: dateOrNull(this.from()),
    to: dateOrNull(this.to()),
  }));

  /** Search AND date range. */
  protected readonly filtered = computed(() =>
    filterEntries(this.allEntries(), this.entryFilters()),
  );

  /**
   * Hint of the PDF and Word entries: why they are disabled (nothing to export), or
   * that they include only the filtered destinations. Null for a complete export.
   */
  protected readonly documentExportHint = computed(() => {
    const count = this.filtered().length;
    if (!count) {
      return EXPORT_LABELS.noDestinations;
    }
    return hasActiveEntryFilters(this.entryFilters()) ? filteredExportHint(count) : null;
  });

  protected readonly countLabel = computed(() =>
    filteredDestinationsLabel(this.filtered().length, this.allEntries().length),
  );

  /** The filtered entries, grouped (or one group without heading), chronologically. */
  protected readonly groups = computed<ShownGroup[]>(() =>
    groupEntries(this.filtered(), this.grouping()).map((group) => ({
      ...group,
      heading:
        this.grouping() === 'none' ? null : entryGroupHeading(group.label, group.entries.length),
    })),
  );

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

  /** PDF or Word: the destinations the page shows (filters), grouped as on the page. */
  protected exportDocument(trip: Trip, format: 'pdf' | 'docx'): void {
    void this.exporter.export({
      kind: 'document',
      format,
      request: { scope: 'trip', trip, filters: this.entryFilters(), grouping: this.grouping() },
    });
  }

  /** JSON: always the complete trip, whatever the filters. */
  protected exportJson(trip: Trip): void {
    void this.exporter.export({ kind: 'backup', trips: [trip] });
  }

  protected async deleteTrip(trip: Trip): Promise<void> {
    if (await this.actions.deleteTrip(trip)) {
      await this.router.navigate(['/trips']);
    }
  }
}
