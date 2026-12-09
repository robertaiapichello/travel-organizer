import type { EntryFilters, EntryGrouping, EntrySort } from '../models/entry-filters.util';
import type { TripStatusFilter } from '../models/trip-filters.util';
import type { Trip } from '../models/trip.model';

/*
 * Library-independent description of an exported PDF or Word document. It is built
 * by buildExportDocument (export-document.util.ts) and consumed by the renderers, which
 * only lay it out: every text is final, in Italian, and every number is formatted.
 */

/** What to export, and from where. */
export type ExportRequest =
  /**
   * The trip page: only the destinations matching the page's search and date range,
   * grouped and sorted as the page shows them.
   */
  | {
      scope: 'trip';
      trip: Trip;
      filters: EntryFilters;
      grouping: EntryGrouping;
      sort: EntrySort;
    }
  /**
   * The trip list: the selected trips with ALL their destinations. `filters` are the
   * list's search and status filter that limited the selection, reported in the
   * document; `grouping` and `sort` are the stored ones of the trip page.
   */
  | {
      scope: 'trips';
      trips: readonly Trip[];
      filters: TripListFilters;
      grouping: EntryGrouping;
      sort: EntrySort;
    };

/** Search and status filter of the trip list. */
export interface TripListFilters {
  query: string;
  status: TripStatusFilter;
}

export interface ExportDocument {
  /** The trip's name, or "Viaggi" for several trips. */
  title: string;
  /** "Generato il 9 dicembre 2026 alle 12:39" (device time). */
  generatedAt: string;
  /** Generation date, yyyy-MM-dd (device calendar), for the file name. */
  generatedOn: string;
  /** Slug of the file name: the trip's name, or "viaggi" for several trips. */
  fileSlug: string;
  /** "Filtri applicati: ricerca «praga»; …", or null when nothing was filtered. */
  filters: string | null;
  trips: ExportTrip[];
}

export interface ExportTrip {
  name: string;
  /** "Organizzato". */
  status: string;
  /** "2 adulti". */
  adults: string;
  notes: string | null;
  /**
   * Computed on the EXPORTED entries, not on the whole trip: distinct routes
   * (destinations), entries (options) and stopovers.
   */
  counters: { destinations: number; options: number; stopovers: number };
  /** "2 destinazioni · 5 opzioni · 2 scali", from `counters`. */
  summary: string;
  /** Empty when no destination is exported. Without grouping: one group, heading null. */
  groups: ExportGroup[];
}

export interface ExportGroup {
  /** "febbraio 2027 · 2 destinazioni · 3 opzioni"; null without grouping. */
  heading: string | null;
  /** In the chosen sort order, as the trip page shows them (see groupRoutes). */
  items: ExportItem[];
}

/**
 * A single destination, laid out as always, or a route group: ONE block with a heading
 * and its options one after the other, each laid out as a single destination.
 */
export type ExportItem =
  | { kind: 'destination'; destination: ExportDestination }
  | { kind: 'route'; route: ExportRouteGroup };

export interface ExportRouteGroup {
  /** "Bari → Bucarest · Solo andata · dicembre 2026". */
  title: string;
  /** In the chosen sort order. */
  options: ExportOption[];
}

export interface ExportOption {
  /** "Opzione 1 di 3". */
  label: string;
  destination: ExportDestination;
}

export interface ExportAirport {
  iata: string;
  city: string;
  /** Italian country name. */
  country: string;
  /** "BRI – Bari, Italia". */
  label: string;
}

export interface ExportDestination {
  /** "Bari → Praga". */
  title: string;
  /** "BRI – Bari, Italia → PRG – Praga, Cechia". */
  route: string;
  origin: ExportAirport;
  destination: ExportAirport;
  /** "Andata e ritorno" / "Solo andata". */
  journey: string;
  /** "10 maggio 2026". */
  departureDate: string;
  returnDate: string | null;
  /** Outbound, then inbound for a round trip. */
  legs: ExportLeg[];
  baggage: string;
  /** "300,00 €". */
  totalPrice: string;
  /** "150,00 €", rounded to the cent (pricePerAdult). */
  pricePerAdult: string;
  notes: string | null;
  link: string | null;
}

export interface ExportLeg {
  /** "Andata" / "Ritorno". */
  title: string;
  /** "10 maggio 2026". */
  date: string;
  /** "BRI → PRG". */
  route: string;
  /** "Diretto", "1 scalo", "2 scali" or "Con scali (non indicati)". */
  connection: string;
  departureTime: string;
  arrivalTime: string;
  /** "+1" for an arrival on the next day, "" on the same day. */
  dayOffset: string;
  /** "22:30 → 06:10 +1". */
  times: string;
  /** "7h 40min"; "" when the times cannot be resolved. */
  duration: string;
  stopovers: ExportStopover[];
}

export interface ExportStopover {
  /** "ZRH – Zurigo, Svizzera". */
  airport: string;
  arrivalTime: string;
  departureTime: string;
  /** "1h 20min"; "" when the times cannot be resolved. */
  layover: string;
}
