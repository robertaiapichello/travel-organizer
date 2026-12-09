import { NgTemplateOutlet } from '@angular/common';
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
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import {
  DEFAULT_ENTRY_GROUPING,
  DEFAULT_ENTRY_SORT,
  type EntryFilters,
  type EntryGrouping,
  ENTRY_GROUPING_KEY,
  ENTRY_GROUPINGS,
  ENTRY_SORT_KEY,
  ENTRY_SORTS,
  type EntrySort,
  filterEntries,
  groupEntries,
  hasActiveEntryFilters,
  queryWords,
} from '../../../core/models/entry-filters.util';
import {
  countDestinations,
  countStopovers,
  type PriceMode,
} from '../../../core/models/trip-rules.util';
import type { Trip, TripEntry } from '../../../core/models/trip.model';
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
  routeCarouselLabel,
  TRIP_DETAIL_LABELS,
  tripSummaryLabel,
} from '../../../shared/labels.constants';
import {
  type CarouselReveal,
  CarouselComponent,
} from '../../../shared/carousel/carousel.component';
import { routeGroupTitleOf } from '../../../shared/route-group/route-group.util';
import { STATUS_TAGS } from '../../../shared/tags/status-tag.util';
import { TagComponent } from '../../../shared/tags/tag.component';
import { EntryCardComponent } from '../entry-card/entry-card.component';
import { TripActionsService } from '../trip-actions.service';
import { TripExportService } from '../export/trip-export.service';

/** An item of a section as shown: a single card, or a carousel of a route group. */
type ShownItem =
  | { kind: 'entry'; key: string; entry: TripEntry }
  | { kind: 'route'; key: string; entries: TripEntry[]; label: string };

/** A section as shown: heading (absent without grouping) and its items. */
interface ShownGroup {
  key: string;
  heading: string | null;
  items: ShownItem[];
}

const dateOrNull = (date: Date | null) =>
  date && !Number.isNaN(date.getTime()) ? toIsoDate(date) : null;

@Component({
  selector: 'app-trip-detail-page',
  imports: [
    NgTemplateOutlet,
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
    MatSelectModule,
    EntryCardComponent,
    CarouselComponent,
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

  /** Per-device preference, same storage as the grouping. */
  protected readonly sort = storedChoice<EntrySort>(
    ENTRY_SORT_KEY,
    ENTRY_SORTS,
    DEFAULT_ENTRY_SORT,
  );

  /** The destination just added or edited: its carousel (if any) shows it. */
  protected readonly revealed = signal<CarouselReveal | null>(null);
  protected readonly entryKey = (entry: TripEntry) => entry.id;

  /** Filters of this visit only (not persisted). */
  protected readonly query = signal('');
  protected readonly fromControl = new FormControl<Date | null>(null);
  protected readonly toControl = new FormControl<Date | null>(null);
  private readonly from = toSignal(this.fromControl.valueChanges, { initialValue: null });
  private readonly to = toSignal(this.toControl.valueChanges, { initialValue: null });

  protected readonly trip = computed(() => this.store.trips().find((t) => t.id === this.id()));

  private readonly allEntries = computed(() => this.trip()?.entries ?? []);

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
   * "2 destinazioni · 5 opzioni · 2 scali": distinct routes and entries among the
   * VISIBLE (filtered) destinations; the stopovers are counted on the whole trip.
   */
  protected readonly tripSummary = computed(() => {
    const trip = this.trip();
    const shown = this.filtered();
    return trip
      ? tripSummaryLabel(countDestinations(shown), shown.length, countStopovers(trip))
      : '';
  });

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

  /**
   * The filtered entries in sections (or one section without heading), chronologically;
   * inside each section, sorted as chosen and merged into route groups.
   */
  protected readonly groups = computed<ShownGroup[]>(() =>
    groupEntries(this.filtered(), this.grouping(), this.sort()).map((group) => ({
      key: group.key,
      heading:
        this.grouping() === 'none'
          ? null
          : entryGroupHeading(group.label, countDestinations(group.entries), group.entries.length),
      items: group.items.map((item): ShownItem =>
        item.kind === 'entry'
          ? item
          : {
              ...item,
              label: routeCarouselLabel(routeGroupTitleOf(item.entries[0]), item.entries.length),
            },
      ),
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
      request: {
        scope: 'trip',
        trip,
        filters: this.entryFilters(),
        grouping: this.grouping(),
        sort: this.sort(),
      },
    });
  }

  /** JSON: always the complete trip, whatever the filters. */
  protected exportJson(trip: Trip): void {
    void this.exporter.export({ kind: 'backup', trips: [trip] });
  }

  /** Adds a destination; once saved, its carousel (if it joins a route group) shows it. */
  protected async addEntry(trip: Trip): Promise<void> {
    this.reveal(await this.actions.addEntry(trip));
  }

  /** Edits a destination; once saved, its carousel shows it (even if it moved). */
  protected async editEntry(trip: Trip, entry: TripEntry): Promise<void> {
    this.reveal(await this.actions.editEntry(trip, entry));
  }

  private reveal(entry: TripEntry | undefined): void {
    if (entry) {
      this.revealed.set({ key: entry.id });
    }
  }

  protected async deleteTrip(trip: Trip): Promise<void> {
    if (await this.actions.deleteTrip(trip)) {
      await this.router.navigate(['/trips']);
    }
  }
}
