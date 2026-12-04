import type { BaggageOption, TripStatus } from '../core/models/trip.model';

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  'to-organize': 'Da organizzare',
  organized: 'Organizzato',
  archived: 'Archiviato',
};

export const BAGGAGE_LABELS: Record<BaggageOption, string> = {
  none: 'Nessun bagaglio',
  'carry-on': 'Bagaglio a mano',
  checked: 'Bagaglio da stiva',
  both: 'Bagaglio a mano e da stiva',
};

export function adultsLabel(adults: number): string {
  return adults === 1 ? '1 adulto' : `${adults} adulti`;
}
