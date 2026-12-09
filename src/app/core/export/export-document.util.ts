import {
  adultsLabel,
  BAGGAGE_LABELS,
  CONNECTION_LABELS,
  dateRangeFilterLabel,
  dayOffsetLabel,
  EXPORT_DOCUMENT_LABELS,
  EXPORT_FILTER_LABELS,
  FLIGHT_LABELS,
  generatedAtLabel,
  JOURNEY_LABELS,
  searchFilterLabel,
  stopoversLabel,
  TRIP_STATUS_FILTER_LABELS,
  TRIP_STATUS_LABELS,
  tripSummaryLabel,
  entryGroupHeading,
  optionLabel,
} from '../../shared/labels.constants';
import { routeGroupTitleOf } from '../../shared/route-group/route-group.util';
import { airportCity, airportLabel, countryName } from '../airports/airport-format.util';
import type { Airport } from '../models/airport.model';
import {
  type EntryFilters,
  type EntryGrouping,
  type EntryItem,
  type EntrySort,
  filterEntries,
  groupEntries,
  hasActiveEntryFilters,
  normalizeDateRange,
  queryWords,
} from '../models/entry-filters.util';
import {
  arrivalDayOffset,
  countDestinations,
  countStopovers,
  formatDuration,
  type LegRoute,
  legRoutes,
  legTotalDuration,
  pricePerAdult,
  type ResolvedLeg,
  resolveLeg,
  stopoverDuration,
} from '../models/trip-rules.util';
import type { FlightLeg, Trip, TripEntry } from '../models/trip.model';
import type {
  ExportAirport,
  ExportDestination,
  ExportDocument,
  ExportGroup,
  ExportItem,
  ExportLeg,
  ExportRequest,
  ExportTrip,
  TripListFilters,
} from './export-document.model';
import { slugify, tripsFileSlug } from './export-file-name.util';

/** Clock and zone of the generation date; defaults to now, in the device's zone. */
export interface ExportClock {
  now: Date;
  /** IANA zone of the "generated on" date and time; the device's zone when omitted. */
  timeZone?: string;
}

/** Separator of origin and destination in routes and titles. */
export const ROUTE_ARROW = '→';

// Grouping always on, as the app's CurrencyPipe: "1.234,56 €" (Intl's Italian default
// leaves 4-digit amounts ungrouped). `true` means "always" since Intl.NumberFormat v3.
const PRICE_FORMAT = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: true,
});

// Calendar dates are formatted at noon UTC, in UTC: never shifted by the device's zone.
const LONG_DATE_FORMAT = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * The destinations of a trip that an export from the trip page includes: those
 * matching the page's search and date range (the same filter as the page).
 */
export function exportedEntries(trip: Trip, filters: EntryFilters): TripEntry[] {
  return filterEntries(trip.entries, filters);
}

/**
 * The document for an export request, or null when there is nothing to export: no
 * trips selected, or (trip page) no destination left by the filters.
 */
export function buildExportDocument(
  request: ExportRequest,
  clock: ExportClock = { now: new Date() },
): ExportDocument | null {
  const { grouping, sort } = request;
  const trips =
    request.scope === 'trip'
      ? [exportTrip(request.trip, exportedEntries(request.trip, request.filters), grouping, sort)]
      : request.trips.map((trip) => exportTrip(trip, trip.entries, grouping, sort));

  if (!trips.length || (request.scope === 'trip' && !trips[0].counters.options)) {
    return null;
  }

  const names = request.scope === 'trip' ? [request.trip] : request.trips;
  return {
    title: names.length === 1 ? names[0].name : EXPORT_DOCUMENT_LABELS.severalTripsTitle,
    generatedAt: generatedAtLabel(...dateAndTime(clock)),
    generatedOn: localIsoDate(clock),
    fileSlug: request.scope === 'trip' ? slugify(request.trip.name) : tripsFileSlug(request.trips),
    filters:
      request.scope === 'trip'
        ? entryFiltersSummary(request.filters)
        : tripListFiltersSummary(request.filters),
    trips,
  };
}

/**
 * "Filtri applicati: ricerca «praga»; dal 01/02/2027 al 28/02/2027", or null when
 * the trip page's search and date range filter nothing.
 */
export function entryFiltersSummary(filters: EntryFilters): string | null {
  if (!hasActiveEntryFilters(filters)) {
    return null;
  }
  const parts: string[] = [];
  if (queryWords(filters.query).length) {
    parts.push(searchFilterLabel(filters.query.trim()));
  }
  const range = normalizeDateRange(filters.from, filters.to);
  if (range.from || range.to) {
    parts.push(dateRangeFilterLabel(shortDate(range.from), shortDate(range.to)));
  }
  return EXPORT_FILTER_LABELS.prefix + parts.join(EXPORT_FILTER_LABELS.separator);
}

/**
 * "Filtri applicati: ricerca «estate»; stato: Organizzato", or null when the trip
 * list shows every trip (blank search, status "Tutti"). The default "Attivi" status
 * IS reported: it hides the archived trips.
 */
export function tripListFiltersSummary(filters: TripListFilters): string | null {
  const parts: string[] = [];
  if (queryWords(filters.query).length) {
    parts.push(searchFilterLabel(filters.query.trim()));
  }
  if (filters.status !== 'all') {
    parts.push(EXPORT_FILTER_LABELS.status + TRIP_STATUS_FILTER_LABELS[filters.status]);
  }
  return parts.length
    ? EXPORT_FILTER_LABELS.prefix + parts.join(EXPORT_FILTER_LABELS.separator)
    : null;
}

function exportTrip(
  trip: Trip,
  entries: TripEntry[],
  grouping: EntryGrouping,
  sort: EntrySort,
): ExportTrip {
  const counters = {
    destinations: countDestinations(entries),
    options: entries.length,
    stopovers: countStopovers({ entries }),
  };
  return {
    name: trip.name,
    status: TRIP_STATUS_LABELS[trip.status],
    adults: adultsLabel(trip.adults),
    notes: trip.notes?.trim() || null,
    counters,
    summary: tripSummaryLabel(counters.destinations, counters.options, counters.stopovers),
    // The same sections, sort and route groups as the trip page.
    groups: groupEntries(entries, grouping, sort).map((group): ExportGroup => ({
      heading:
        grouping === 'none'
          ? null
          : entryGroupHeading(group.label, countDestinations(group.entries), group.entries.length),
      items: group.items.map((item) => exportItem(item, trip.adults)),
    })),
  };
}

function exportItem(item: EntryItem, adults: number): ExportItem {
  if (item.kind === 'entry') {
    return { kind: 'destination', destination: exportDestination(item.entry, adults) };
  }
  const count = item.entries.length;
  return {
    kind: 'route',
    route: {
      title: routeGroupTitleOf(item.entries[0]),
      options: item.entries.map((entry, index) => ({
        label: optionLabel(index, count),
        destination: exportDestination(entry, adults),
      })),
    },
  };
}

function exportDestination(entry: TripEntry, adults: number): ExportDestination {
  const routes = legRoutes(entry);
  const legs = [exportLeg('outbound', entry.outbound, routes.outbound)];
  if (entry.inbound && routes.inbound) {
    legs.push(exportLeg('inbound', entry.inbound, routes.inbound));
  }
  return {
    title: `${airportCity(entry.origin)} ${ROUTE_ARROW} ${airportCity(entry.destination)}`,
    route: `${airportLabel(entry.origin)} ${ROUTE_ARROW} ${airportLabel(entry.destination)}`,
    origin: exportAirport(entry.origin),
    destination: exportAirport(entry.destination),
    journey: entry.returnDate ? JOURNEY_LABELS.roundTrip : JOURNEY_LABELS.oneWay,
    departureDate: longDate(entry.departureDate),
    returnDate: entry.returnDate ? longDate(entry.returnDate) : null,
    legs,
    baggage: BAGGAGE_LABELS[entry.baggage],
    totalPrice: formatPrice(entry.totalPrice),
    pricePerAdult: formatPrice(pricePerAdult(entry.totalPrice, adults)),
    notes: entry.notes?.trim() || null,
    link: entry.link?.trim() || null,
  };
}

function exportAirport(airport: Airport): ExportAirport {
  return {
    iata: airport.iata,
    city: airportCity(airport),
    country: countryName(airport.country),
    label: airportLabel(airport),
  };
}

function exportLeg(key: 'outbound' | 'inbound', leg: FlightLeg, route: LegRoute): ExportLeg {
  const resolved = tryResolve(leg, route);
  const dayOffset = dayOffsetLabel(resolved ? arrivalDayOffset(resolved) : null);
  return {
    title: FLIGHT_LABELS[key],
    date: longDate(route.date),
    route: `${route.from.iata} ${ROUTE_ARROW} ${route.to.iata}`,
    connection: connectionLabel(leg),
    departureTime: leg.departureTime,
    arrivalTime: leg.arrivalTime,
    dayOffset,
    times: `${leg.departureTime} ${ROUTE_ARROW} ${leg.arrivalTime}${dayOffset ? ` ${dayOffset}` : ''}`,
    duration: resolved ? formatDuration(legTotalDuration(resolved)) : '',
    stopovers: leg.stopovers.map((stop, i) => ({
      airport: airportLabel(stop.airport),
      arrivalTime: stop.arrivalTime,
      departureTime: stop.departureTime,
      layover: resolved ? formatDuration(stopoverDuration(resolved.stopovers[i])) : '',
    })),
  };
}

function connectionLabel(leg: FlightLeg): string {
  if (leg.direct) {
    return CONNECTION_LABELS.direct;
  }
  return leg.stopovers.length
    ? stopoversLabel(leg.stopovers.length)
    : EXPORT_DOCUMENT_LABELS.unknownStopovers;
}

function tryResolve(leg: FlightLeg, route: LegRoute): ResolvedLeg | null {
  try {
    return resolveLeg(leg, route);
  } catch {
    // Stored entries are validated by the store; never fail an export on bad data.
    return null;
  }
}

/** "300,00 €" (Italian format, EUR). */
export function formatPrice(amount: number): string {
  return PRICE_FORMAT.format(amount);
}

/** "2026-05-10" -> "10 maggio 2026". */
export function longDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return LONG_DATE_FORMAT.format(Date.UTC(year, month - 1, day, 12));
}

/** "2027-02-01" -> "01/02/2027"; null stays null. */
function shortDate(isoDate: string | undefined): string | null {
  if (!isoDate) {
    return null;
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

/** Calendar parts of the clock's instant in its zone. */
function clockParts({ now, timeZone }: ExportClock): Record<string, string> {
  const parts: Record<string, string> = {};
  const format = new Intl.DateTimeFormat('it-IT', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  for (const part of format.formatToParts(now)) {
    parts[part.type] = part.value;
  }
  return parts;
}

/** ["9 dicembre 2026", "12:39"] in the clock's zone. */
function dateAndTime(clock: ExportClock): [string, string] {
  const parts = clockParts(clock);
  return [
    longDate(`${parts['year']}-${parts['month']}-${parts['day']}`),
    `${parts['hour']}:${parts['minute']}`,
  ];
}

/** "2026-12-09" in the clock's zone. */
function localIsoDate(clock: ExportClock): string {
  const parts = clockParts(clock);
  return `${parts['year']}-${parts['month']}-${parts['day']}`;
}
