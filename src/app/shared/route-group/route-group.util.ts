import { airportCity } from '../../core/airports/airport-format.util';
import { journeyType, monthLabel } from '../../core/models/entry-filters.util';
import type { TripEntry } from '../../core/models/trip.model';
import { JOURNEY_LABELS, routeGroupTitle } from '../labels.constants';

/**
 * "Bari → Bucarest · Solo andata · dicembre 2026": the title of the route group an
 * entry belongs to (see routeKey), shared by the trip page and the exports.
 */
export function routeGroupTitleOf(entry: TripEntry): string {
  return routeGroupTitle(
    airportCity(entry.origin),
    airportCity(entry.destination),
    journeyType(entry) === 'round-trip' ? JOURNEY_LABELS.roundTrip : JOURNEY_LABELS.oneWay,
    monthLabel(entry.departureDate.slice(0, 7)),
  );
}
