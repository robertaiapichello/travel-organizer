import type { BaggageOption, TripStatus } from '../core/models/trip.model';
import type { TripStatusFilter } from '../core/models/trip-filters';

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

/** Per-leg connection tags of a round-trip destination. */
export const LEG_CONNECTION_LABELS = {
  outbound: { direct: 'Andata diretta', 'with-stops': 'Andata con scali' },
  inbound: { direct: 'Ritorno diretto', 'with-stops': 'Ritorno con scali' },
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

/** Wording of the flight legs in the destination form and card. */
export const FLIGHT_LABELS = {
  outbound: 'Andata',
  inbound: 'Ritorno',
  localTimesNote: 'Orari locali di ciascun aeroporto.',
  direct: 'Diretto',
  departureTime: 'Ora di partenza',
  arrivalTime: 'Ora di arrivo',
  timeRequired: "Indica l'ora",
  timeInvalid: 'Ora non valida (hh:mm)',
  stopover: 'Scalo',
  stopoverAirport: 'Aeroporto di scalo',
  stopoverArrival: 'Arrivo allo scalo',
  stopoverDeparture: 'Ripartenza',
  layover: 'Sosta',
  addStopover: 'Aggiungi scalo',
  noStopoversHint: 'Nessuno scalo indicato: gli scali sono sconosciuti.',
  totalDuration: 'Durata totale',
  tooLong: 'Durata oltre 48 ore: probabilmente un orario è sbagliato',
  inboundBeforeOutbound: "Il ritorno deve partire dopo l'arrivo dell'andata",
  removeInboundTitle: 'Rimuovere il ritorno?',
  removeInboundMessage:
    'Senza data di ritorno i dati del volo di ritorno (orari e scali) verranno eliminati.',
  removeInboundConfirm: 'Rimuovi',
  switchToDirectTitle: 'Passare a volo diretto?',
  switchToDirectMessage:
    'Passando a volo diretto verranno eliminati gli scali inseriti. Continuare?',
  switchToDirectConfirm: 'Continua',
} as const;

/** "Rimuovi scalo 2" (accessible name of a stopover's remove button). */
export function removeStopoverLabel(index: number): string {
  return `Rimuovi ${FLIGHT_LABELS.stopover.toLowerCase()} ${index + 1}`;
}

/** "+1" / "-1" next to an arrival time on another day; empty on the same day. */
export function dayOffsetLabel(days: number | null): string {
  return days ? `${days > 0 ? '+' : '−'}${Math.abs(days)}` : '';
}

/** "1 scalo" / "2 scali". */
export function stopoversLabel(count: number): string {
  return count === 1 ? '1 scalo' : `${count} scali`;
}

/** Controls to browse the destinations of a trip (view, grouping, filters). */
export const ENTRY_BROWSE_LABELS = {
  controls: 'Opzioni di visualizzazione',
  view: 'Vista',
  viewCards: 'Box',
  viewTable: 'Tabella',
  grouping: 'Raggruppa',
  groupNone: 'Nessuno',
  groupMonth: 'Per mese',
  groupDay: 'Per giorno',
  search: 'Cerca destinazione',
  searchPlaceholder: 'Città, aeroporto, note…',
  clearSearch: 'Cancella ricerca',
  from: 'Dal',
  to: 'Al',
  resetRange: 'Azzera',
  resetRangeLabel: 'Azzera intervallo di date',
  invalidDate: 'Data non valida (gg/mm/aaaa)',
  noResults: 'Nessuna destinazione trovata',
  resetFilters: 'Azzera filtri',
} as const;

/** "3 di 8 destinazioni": result count while a filter is active. */
export function filteredDestinationsLabel(shown: number, total: number): string {
  return `${shown} di ${destinationsLabel(total)}`;
}

/** "febbraio 2027 · 3 destinazioni": heading of a group of destinations. */
export function entryGroupHeading(label: string, count: number): string {
  return `${label} · ${destinationsLabel(count)}`;
}

/** Column headers of the destinations table. */
export const ENTRY_TABLE_LABELS = {
  table: 'Tabella destinazioni',
  route: 'Destinazione',
  departure: 'Partenza',
  return: 'Ritorno',
  outboundDuration: 'Durata andata',
  inboundDuration: 'Durata ritorno',
  connection: 'Scali',
  baggage: 'Bagaglio',
  price: 'Prezzo',
  actions: 'Azioni',
  oneWay: 'Solo andata',
  notAvailable: '—',
} as const;

/** "Ordina per Prezzo": accessible description of a sortable column header. */
export function sortByLabel(column: string): string {
  return `Ordina per ${column}`;
}

/** Status filter chips of the trip list. */
export const TRIP_STATUS_FILTER_LABELS: Record<TripStatusFilter, string> = {
  active: 'Attivi',
  'to-organize': 'Da organizzare',
  organized: 'Organizzato',
  archived: 'Archiviati',
  all: 'Tutti',
};

/** Search, filter and empty states of the trip list. */
export const TRIP_LIST_LABELS = {
  search: 'Cerca viaggio',
  searchPlaceholder: 'Nome o note',
  clearSearch: 'Cancella ricerca',
  statusFilter: 'Filtra per stato',
  noTrips: 'Nessun viaggio ancora. Inizia con “Nuovo viaggio”.',
  noMatches: 'Nessun viaggio corrisponde ai filtri.',
  showAll: 'Mostra tutti i viaggi',
} as const;
