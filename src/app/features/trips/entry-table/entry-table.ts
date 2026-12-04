import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { type Sort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { airportCity } from '../../../core/airports/airport-format';
import { compareEntries } from '../../../core/models/entry-filters';
import {
  formatDuration,
  legRoutes,
  legTotalDuration,
  pricePerAdult,
  resolveLeg,
} from '../../../core/models/trip-rules';
import { BAGGAGE_OPTIONS, type FlightLeg, type TripEntry } from '../../../core/models/trip.model';
import {
  BAGGAGE_LABELS,
  deleteDestinationLabel,
  editDestinationLabel,
  ENTRY_TABLE_LABELS,
  sortByLabel,
} from '../../../shared/labels';
import { entryTags } from '../../../shared/tags/entry-tags';
import type { PriceMode } from '../entry-card/entry-card';

export type EntrySortColumn =
  | 'route'
  | 'departure'
  | 'return'
  | 'outboundDuration'
  | 'inboundDuration'
  | 'connection'
  | 'baggage'
  | 'price';

/** No sort: entries keep the order they are given in. */
export const NO_SORT: Sort = { active: '', direction: '' };

/** One table row: display values plus the sort key of every column. */
interface EntryRow {
  entry: TripEntry;
  route: string;
  departureTime: string;
  returnTime: string | null;
  outboundDuration: number | null;
  inboundDuration: number | null;
  /** "Diretto" / "Con scali", or one per leg for a round trip. */
  connections: string[];
  stops: number;
  baggage: string;
  price: number;
  editLabel: string;
  deleteLabel: string;
}

type SortKey = string | number | null;

const SORT_KEYS: Record<EntrySortColumn, (row: EntryRow) => SortKey> = {
  route: (row) => row.route,
  departure: (row) => `${row.entry.departureDate} ${row.departureTime}`,
  return: (row) => (row.entry.returnDate ? `${row.entry.returnDate} ${row.returnTime}` : null),
  outboundDuration: (row) => row.outboundDuration,
  inboundDuration: (row) => row.inboundDuration,
  connection: (row) => row.stops,
  baggage: (row) => BAGGAGE_OPTIONS.indexOf(row.entry.baggage),
  // Per-adult prices share the trip's adults, so the order is the same as by total.
  price: (row) => row.entry.totalPrice,
};

/**
 * Destinations of a trip as a sortable Material table. The sort state is owned by the
 * parent (`sort` / `sortChange`), so several tables (one per group) sort alike.
 */
@Component({
  selector: 'app-entry-table',
  imports: [CurrencyPipe, DatePipe, MatButtonModule, MatIconModule, MatSortModule, MatTableModule],
  templateUrl: './entry-table.html',
  styleUrl: './entry-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryTable {
  readonly entries = input.required<readonly TripEntry[]>();
  readonly adults = input.required<number>();
  readonly priceMode = input<PriceMode>('total');
  readonly sort = input<Sort>(NO_SORT);
  /** Accessible name of the table (e.g. the heading of its group). */
  readonly label = input<string>(ENTRY_TABLE_LABELS.table);

  readonly sortChange = output<Sort>();
  readonly edit = output<TripEntry>();
  readonly remove = output<TripEntry>();

  protected readonly labels = ENTRY_TABLE_LABELS;
  protected readonly sortByLabel = sortByLabel;
  protected readonly formatDuration = formatDuration;
  protected readonly trackByEntry = (_: number, row: EntryRow) => row.entry.id;
  protected readonly columns = [
    'route',
    'departure',
    'return',
    'outboundDuration',
    'inboundDuration',
    'connection',
    'baggage',
    'price',
    'actions',
  ];

  protected readonly rows = computed(() => {
    const rows = this.entries().map((entry) => entryRow(entry, this.adults(), this.priceMode()));
    const { active, direction } = this.sort();
    const keyOf = SORT_KEYS[active as EntrySortColumn];
    if (!keyOf || !direction) {
      return rows;
    }
    const sign = direction === 'asc' ? 1 : -1;
    return rows.sort(
      (a, b) => compareKeys(keyOf(a), keyOf(b), sign) || compareEntries(a.entry, b.entry),
    );
  });
}

/** Ascending (sign 1) or descending (-1); missing values always last. */
function compareKeys(a: SortKey, b: SortKey, sign: number): number {
  if (a === null || b === null) {
    return a === b ? 0 : a === null ? 1 : -1;
  }
  const order = typeof a === 'number' ? a - (b as number) : a.localeCompare(b as string, 'it');
  return order * sign;
}

/** Total duration of a leg in minutes, or null when it cannot be resolved. */
function legMinutes(leg: FlightLeg | undefined, route: Parameters<typeof resolveLeg>[1] | null) {
  if (!leg || !route) {
    return null;
  }
  try {
    return legTotalDuration(resolveLeg(leg, route));
  } catch {
    // Stored entries are validated by the store; never break the table on bad data.
    return null;
  }
}

function legStops(leg: FlightLeg | undefined): number {
  // A leg "with stops" but no stopovers listed still has at least one stop.
  return !leg || leg.direct ? 0 : Math.max(1, leg.stopovers.length);
}

function entryRow(entry: TripEntry, adults: number, priceMode: PriceMode): EntryRow {
  const routes = legRoutes(entry);
  const from = airportCity(entry.origin);
  const to = airportCity(entry.destination);
  return {
    entry,
    route: `${from} → ${to}`,
    departureTime: entry.outbound.departureTime,
    returnTime: entry.inbound?.departureTime ?? null,
    outboundDuration: legMinutes(entry.outbound, routes.outbound),
    inboundDuration: legMinutes(entry.inbound, routes.inbound ?? null),
    connections: entryTags(entry)
      .filter((tag) => tag.category === 'direct' || tag.category === 'with-stops')
      .map((tag) => tag.label),
    stops: legStops(entry.outbound) + legStops(entry.inbound),
    baggage: BAGGAGE_LABELS[entry.baggage],
    price: priceMode === 'per-adult' ? pricePerAdult(entry.totalPrice, adults) : entry.totalPrice,
    editLabel: editDestinationLabel(entry.origin.iata, entry.destination.iata),
    deleteLabel: deleteDestinationLabel(entry.origin.iata, entry.destination.iata),
  };
}
