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

/** Flight connection of a destination, shown as a tag on its card. */
export const CONNECTION_LABELS = {
  direct: 'Diretto',
  'with-stops': 'Con scali',
} as const;

/** Journey type of a destination, used as accessible label and tooltip of the route arrow. */
export const JOURNEY_LABELS = {
  roundTrip: 'Andata e ritorno',
  oneWay: 'Solo andata',
} as const;

/** Accessible name of the tag group on a destination card. */
export const DESTINATION_TAGS_LABEL = 'Caratteristiche';

export function adultsLabel(adults: number): string {
  return adults === 1 ? '1 adulto' : `${adults} adulti`;
}

/**
 * UI wording for the items a trip contains (TripEntry in the data model).
 * In the UI they are always called "destinazione/destinazioni".
 */
export const DESTINATION_LABELS = {
  sectionTitle: 'Destinazioni',
  add: 'Aggiungi destinazione',
  createTitle: 'Nuova destinazione',
  editTitle: 'Modifica destinazione',
  delete: 'Elimina destinazione',
  empty: 'Nessuna destinazione. Aggiungi la prima con “Aggiungi destinazione”.',
  added: 'Destinazione aggiunta',
  updated: 'Destinazione aggiornata',
  deleted: 'Destinazione eliminata',
  deleteConfirmTitle: 'Eliminare la destinazione?',
} as const;

/** "1 destinazione" / "N destinazioni". */
export function destinationsLabel(count: number): string {
  return count === 1 ? '1 destinazione' : `${count} destinazioni`;
}

/** Accessible name of the edit button on a destination card. */
export function editDestinationLabel(origin: string, destination: string): string {
  return `${DESTINATION_LABELS.editTitle} ${origin} → ${destination}`;
}

/** Accessible name of the delete button on a destination card. */
export function deleteDestinationLabel(origin: string, destination: string): string {
  return `${DESTINATION_LABELS.delete} ${origin} → ${destination}`;
}

/** Body of the confirmation dialog shown before deleting a destination. */
export function deleteDestinationMessage(origin: string, destination: string): string {
  return `${origin} → ${destination} verrà eliminata definitivamente.`;
}

/** Body of the confirmation dialog shown before deleting a trip. */
export function deleteTripMessage(tripName: string): string {
  return `"${tripName}" e tutte le sue destinazioni verranno eliminati definitivamente.`;
}

/** Messages of the airport autocomplete fields. */
export const AIRPORT_FIELD_LABELS = {
  required: 'Indica un aeroporto',
  notSelected: 'Seleziona un aeroporto dalla lista',
  sameAirport: 'Partenza e destinazione non possono essere lo stesso aeroporto',
  loading: 'Caricamento aeroporti…',
  loadError: 'Impossibile caricare gli aeroporti. Riprova.',
  noResults: 'Nessun aeroporto trovato',
  placeholder: 'Città, aeroporto o codice (es. BRI)',
} as const;
