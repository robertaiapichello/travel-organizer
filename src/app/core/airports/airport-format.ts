import type { Airport } from '../models/airport.model';

const regionNames = new Intl.DisplayNames(['it'], { type: 'region', fallback: 'code' });

/** Italian name of an ISO 3166-1 alpha-2 country code ("IT" -> "Italia"); the code if unknown. */
export function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** The airport's city, or its name when the dataset has no city. */
export function airportCity(airport: Airport): string {
  return airport.city || airport.name;
}

/** Option and input label: "BRI – Bari, Italia". */
export function airportLabel(airport: Airport): string {
  return `${airport.iata} – ${airportCity(airport)}, ${countryName(airport.country)}`;
}
