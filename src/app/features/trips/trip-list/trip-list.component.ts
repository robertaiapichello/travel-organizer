import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { type MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import type { ExportRequest } from '../../../core/export/export-document.model';
import {
  DEFAULT_ENTRY_GROUPING,
  DEFAULT_ENTRY_SORT,
  ENTRY_GROUPING_KEY,
  ENTRY_GROUPINGS,
  ENTRY_SORT_KEY,
  ENTRY_SORTS,
} from '../../../core/models/entry-filters.util';
import {
  DEFAULT_TRIP_STATUS_FILTER,
  filterTrips,
  TRIP_STATUS_FILTERS,
  type TripStatusFilter,
} from '../../../core/models/trip-filters.util';
import { countDestinations, countStopovers } from '../../../core/models/trip-rules.util';
import { TripStore } from '../../../core/state/trip.store';
import { readStoredChoice, storedChoice } from '../../../core/utils/stored-choice.util';
import {
  adultsLabel,
  BACKUP_LABELS,
  COMMON_LABELS,
  deleteTripLabel,
  editTripLabel,
  EXPORT_LABELS,
  SELECTION_LABELS,
  selectedTripsLabel,
  selectTripLabel,
  TRIP_LIST_LABELS,
  TRIP_STATUS_FILTER_LABELS,
  tripSummaryLabel,
} from '../../../shared/labels.constants';
import { STATUS_TAGS } from '../../../shared/tags/status-tag.util';
import { TagComponent } from '../../../shared/tags/tag.component';
import { TripActionsService } from '../trip-actions.service';
import { TripExportService } from '../export/trip-export.service';

/** localStorage key (see storedChoice) of the status filter. */
export const TRIP_LIST_STATUS_KEY = 'trip-list.status';

@Component({
  selector: 'app-trip-list-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatChipsModule,
    TagComponent,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
  ],
  templateUrl: './trip-list.component.html',
  styleUrl: './trip-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripListComponent {
  protected readonly store = inject(TripStore);
  protected readonly actions = inject(TripActionsService);
  protected readonly exporter = inject(TripExportService);

  protected readonly statusTags = STATUS_TAGS;
  protected readonly adultsLabel = adultsLabel;
  protected readonly labels = TRIP_LIST_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly editTripLabel = editTripLabel;
  protected readonly deleteTripLabel = deleteTripLabel;
  protected readonly statusFilters = TRIP_STATUS_FILTERS;
  protected readonly statusFilterLabels = TRIP_STATUS_FILTER_LABELS;
  protected readonly exportLabels = EXPORT_LABELS;
  protected readonly backupLabels = BACKUP_LABELS;
  protected readonly selectionLabels = SELECTION_LABELS;
  protected readonly selectTripLabel = selectTripLabel;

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
      // Counted as the trip page counts an unfiltered trip: routes, entries, stopovers.
      summary: tripSummaryLabel(
        countDestinations(trip.entries),
        trip.entries.length,
        countStopovers(trip),
      ),
    })),
  );

  /** Ids of the trips shown, in their order. */
  private readonly visibleIds = computed(() => this.cards().map((card) => card.trip.id));

  /** Selection mode: a checkbox on each visible card and the selection action bar. */
  protected readonly selecting = signal(false);

  /**
   * Selected trip ids. Only visible trips can be selected: when the search, the status
   * filter or the trips change, the trips no longer visible leave the selection.
   */
  protected readonly selectedIds = linkedSignal<readonly string[], ReadonlySet<string>>({
    source: this.visibleIds,
    computation: (visible, previous) => new Set(visible.filter((id) => previous?.value.has(id))),
  });

  /** The selected trips, in the order shown. */
  protected readonly selectedTrips = computed(() =>
    this.cards()
      .map((card) => card.trip)
      .filter((trip) => this.selectedIds().has(trip.id)),
  );

  protected readonly selectedLabel = computed(() =>
    selectedTripsLabel(this.selectedTrips().length),
  );

  protected readonly allVisibleSelected = computed(
    () => this.visibleIds().length > 0 && this.selectedIds().size === this.visibleIds().length,
  );

  protected toggleSelecting(): void {
    this.selecting.update((on) => !on);
    this.selectedIds.set(new Set());
  }

  protected toggleSelected(id: string, selected: boolean): void {
    const next = new Set(this.selectedIds());
    if (selected) {
      next.add(id);
    } else {
      next.delete(id);
    }
    this.selectedIds.set(next);
  }

  /** Selects every VISIBLE trip (those matching the search and the status filter). */
  protected selectAll(): void {
    this.selectedIds.set(new Set(this.visibleIds()));
  }

  /** PDF or Word of the selected trips: ONE file, every destination, nothing deleted. */
  protected exportSelection(format: 'pdf' | 'docx'): void {
    void this.exporter.export({ kind: 'document', format, request: this.selectionRequest() });
  }

  /** JSON of the selected trips, complete. */
  protected exportSelectionJson(): void {
    void this.exporter.export({ kind: 'backup', trips: this.selectedTrips() });
  }

  protected async exportAndDelete(): Promise<void> {
    const { deleted } = await this.exporter.exportAndDelete(this.selectionRequest());
    if (deleted.length) {
      this.selecting.set(false);
    }
  }

  /** "Backup completo": every trip, complete, whatever the filters and the selection. */
  protected backupAll(): void {
    void this.exporter.export({ kind: 'backup', trips: this.store.trips() });
  }

  protected async importBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    // Reset first, so picking the same file again triggers a new import.
    input.value = '';
    if (file) {
      await this.exporter.importBackup(file);
    }
  }

  /**
   * Selected trips with ALL their destinations, the list filters that limited the
   * selection, and the trip page's stored grouping and sort (safe defaults when missing).
   */
  private selectionRequest(): Extract<ExportRequest, { scope: 'trips' }> {
    return {
      scope: 'trips',
      trips: this.selectedTrips(),
      filters: { query: this.query(), status: this.statusFilter() },
      grouping: readStoredChoice(ENTRY_GROUPING_KEY, ENTRY_GROUPINGS, DEFAULT_ENTRY_GROUPING),
      sort: readStoredChoice(ENTRY_SORT_KEY, ENTRY_SORTS, DEFAULT_ENTRY_SORT),
    };
  }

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
