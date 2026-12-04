/**
 * An airport, stored as a snapshot inside trip entries (so saved trips do not depend
 * on a later version of the airport dataset).
 */
export interface Airport {
  /** IATA code, e.g. "BRI". */
  iata: string;
  name: string;
  /** May be empty for some small airports: use airportCity() to display it. */
  city: string;
  /** ISO 3166-1 alpha-2 country code, e.g. "IT" (shown localised, e.g. "Italia"). */
  country: string;
  /** IANA time zone, e.g. "Europe/Rome". */
  tz: string;
}
