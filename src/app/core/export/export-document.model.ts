import type { EntryFilters, EntryGrouping } from '../models/entry-filters.util';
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
   * grouped as the page shows them.
   */
  | { scope: 'trip'; trip: Trip; filters: EntryFilters; grouping: EntryGrouping }
  /**
   * The trip list: the selected trips with ALL their destinations. `filters` are the
   * list's search and status filter that limited the selection, reported in the
   * document; `grouping` is the stored grouping of the trip page.
   */
  | {
      scope: 'trips';
      trips: readonly Trip[];
      filters: TripListFilters;
      grouping: EntryGrouping;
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
  /** Computed on the EXPORTED destinations, not on the whole trip. */
  counters: { destinations: number; stopovers: number };
  /** "3 destinazioni · 2 scali", from `counters`. */
  summary: string;
  /** Empty when no destination is exported. Without grouping: one group, heading null. */
  groups: ExportGroup[];
}

export interface ExportGroup {
  /** "febbraio 2027 · 3 destinazioni"; null without grouping. */
  heading: string | null;
  /** Sorted by departure date, then price. */
  destinations: ExportDestination[];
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
