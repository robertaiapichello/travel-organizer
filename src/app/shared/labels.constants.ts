import type { BaggageOption, TripStatus } from '../core/models/trip.model';
import type { TripStatusFilter } from '../core/models/trip-filters.util';

/*
 * Every user-visible Italian string of the app, grouped by feature area. Code and
 * comments stay in English; templates and components read their wording from here.
 */

// ---------------------------------------------------------------------------------------
// App shell and shared wording
// ---------------------------------------------------------------------------------------

/** Brand and browser tab titles. */
export const APP_LABELS = {
  brand: 'Travel Organizer',
  tripListTitle: 'Viaggi · Travel Organizer',
  tripDetailTitle: 'Dettaglio viaggio · Travel Organizer',
  loginTitle: 'Accedi · Travel Organizer',
} as const;

/** Colour theme toggle of the app shell. */
export const THEME_LABELS = {
  modes: { auto: 'automatico', light: 'chiaro', dark: 'scuro' },
} as const;

/** "Tema: automatico. Passa al tema chiaro": accessible name and tooltip of the toggle. */
export function themeToggleLabel(
  current: keyof typeof THEME_LABELS.modes,
  next: keyof typeof THEME_LABELS.modes,
): string {
  return `Tema: ${THEME_LABELS.modes[current]}. Passa al tema ${THEME_LABELS.modes[next]}`;
}

/** New app version downloaded by the service worker (snack bar). */
export const APP_UPDATE_LABELS = {
  available: 'Nuova versione disponibile',
  reload: 'Aggiorna',
} as const;

/** Generic actions and messages shared by several screens. */
export const COMMON_LABELS = {
  edit: 'Modifica',
  delete: 'Elimina',
  cancel: 'Annulla',
  save: 'Salva',
  confirm: 'Conferma',
  retry: 'Riprova',
  close: 'Chiudi',
  status: 'Stato',
  notes: 'Note',
  operationFailed: 'Operazione non riuscita. Riprova.',
  datePlaceholder: 'gg/mm/aaaa',
  invalidDate: 'Data non valida (gg/mm/aaaa)',
  /** Shown in place of a value that cannot be computed yet. */
  notAvailable: '—',
} as const;

/** Accessible labels of the Material datepicker (calendar navigation). */
export const DATEPICKER_LABELS = {
  calendar: 'Calendario',
  openCalendar: 'Apri calendario',
  closeCalendar: 'Chiudi calendario',
  prevMonth: 'Mese precedente',
  nextMonth: 'Mese successivo',
  prevYear: 'Anno precedente',
  nextYear: 'Anno successivo',
  prevMultiYear: '24 anni precedenti',
  nextMultiYear: '24 anni successivi',
  switchToMonthView: 'Scegli data',
  switchToMultiYearView: 'Scegli mese e anno',
} as const;

// ---------------------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------------------

/** Account menu of the toolbar and the loading state while the session is restored. */
export const AUTH_LABELS = {
  /** Accessible name of the progress bar shown while the saved session is restored. */
  checkingSession: "Verifica dell'accesso in corso",
  accountMenu: 'Account',
  logout: 'Esci',
  logoutFailed: 'Uscita non riuscita. Riprova.',
} as const;

/** "Account: anna@example.com": accessible name of the account menu button. */
export function accountMenuLabel(email: string | null): string {
  return email ? `${AUTH_LABELS.accountMenu}: ${email}` : AUTH_LABELS.accountMenu;
}

/** Login page: form, password reset and error messages (never tell whether an email exists). */
export const LOGIN_LABELS = {
  title: 'Accedi',
  intro: 'Il tuo taccuino di viaggio: destinazioni, voli e prezzi.',
  email: 'Email',
  emailRequired: "L'email è obbligatoria",
  emailInvalid: 'Inserisci un indirizzo email valido',
  password: 'Password',
  passwordRequired: 'La password è obbligatoria',
  showPassword: 'Mostra password',
  hidePassword: 'Nascondi password',
  submit: 'Accedi',
  forgotPassword: 'Password dimenticata?',
  resetNeedsEmail: 'Inserisci la tua email qui sopra, poi scegli “Password dimenticata?”.',
  resetSent:
    "Se l'indirizzo corrisponde a un account, riceverai a breve un'email con il link per reimpostare la password.",
  resetFailed: "Invio dell'email non riuscito. Riprova.",
  wrongCredentials: 'Email o password non corretti.',
  tooManyAttempts: 'Troppi tentativi. Attendi qualche minuto e riprova.',
  networkError: 'Connessione assente. Controlla la rete e riprova.',
  genericError: 'Accesso non riuscito. Riprova.',
} as const;

// ---------------------------------------------------------------------------------------
// Trips
// ---------------------------------------------------------------------------------------

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  'to-organize': 'Da organizzare',
  organized: 'Organizzato',
  archived: 'Archiviato',
};

export function adultsLabel(adults: number): string {
  return adults === 1 ? '1 adulto' : `${adults} adulti`;
}

/** Create, edit and delete a trip: dialog titles, confirmations and snack bars. */
export const TRIP_LABELS = {
  createTitle: 'Nuovo viaggio',
  editTitle: 'Modifica viaggio',
  created: 'Viaggio creato',
  updated: 'Viaggio aggiornato',
  deleted: 'Viaggio eliminato',
  deleteConfirmTitle: 'Eliminare il viaggio?',
  tooLarge:
    'Il viaggio è troppo grande per essere salvato. Elimina qualche opzione o accorcia le note.',
} as const;

/** Body of the confirmation dialog shown before deleting a trip. */
export function deleteTripMessage(tripName: string): string {
  return `"${tripName}" e tutte le sue opzioni verranno eliminati definitivamente.`;
}

/** Fields and validation messages of the trip form. */
export const TRIP_FORM_LABELS = {
  name: 'Nome',
  nameRequired: 'Il nome è obbligatorio',
  status: COMMON_LABELS.status,
  adults: 'Adulti',
  adultsRequired: 'Indica il numero di adulti',
  adultsMin: 'Almeno 1 adulto',
  adultsInteger: 'Deve essere un numero intero',
  notes: COMMON_LABELS.notes,
} as const;

/**
 * "2 destinazioni · 5 opzioni · 2 scali" / "1 destinazione · 1 opzione · 1 scalo": size
 * of a trip. Destinations are the distinct origin -> destination pairs, options the
 * entries (see countDestinations). The stopover part is left out when there are none.
 */
export function tripSummaryLabel(destinations: number, options: number, stopovers: number): string {
  const label = destinationsAndOptionsLabel(destinations, options);
  return stopovers > 0 ? `${label} · ${stopoversLabel(stopovers)}` : label;
}

/** "2 destinazioni · 5 opzioni". */
export function destinationsAndOptionsLabel(destinations: number, options: number): string {
  return `${destinationsLabel(destinations)} · ${optionsLabel(options)}`;
}

/** "1 opzione" / "N opzioni": the entries (flight options) of a trip or a route. */
export function optionsLabel(count: number): string {
  return count === 1 ? '1 opzione' : `${count} opzioni`;
}

// ---------------------------------------------------------------------------------------
// Trip list page
// ---------------------------------------------------------------------------------------

/** Trip list page: header, search, filter, cards and empty states. */
export const TRIP_LIST_LABELS = {
  title: 'I miei viaggi',
  newTrip: TRIP_LABELS.createTitle,
  loading: 'Caricamento viaggi',
  loadError: 'Impossibile caricare i viaggi.',
  list: 'Elenco viaggi',
  open: 'Apri',
  search: 'Cerca viaggio',
  searchPlaceholder: 'Nome o note',
  clearSearch: 'Cancella ricerca',
  statusFilter: 'Filtra per stato',
  noTrips: 'Nessun viaggio, per ora. Annota qui il prossimo: destinazioni, voli e prezzi.',
  createFirst: 'Crea il primo viaggio',
  noMatches: 'Nessun viaggio corrisponde ai filtri.',
  showAll: 'Mostra tutti i viaggi',
} as const;

/** Status filter chips of the trip list. */
export const TRIP_STATUS_FILTER_LABELS: Record<TripStatusFilter, string> = {
  active: 'Attivi',
  'to-organize': 'Da organizzare',
  organized: 'Organizzato',
  archived: 'Archiviati',
  all: 'Tutti',
};

/** "Modifica Estate": accessible name of the edit button of a trip card. */
export function editTripLabel(tripName: string): string {
  return `${COMMON_LABELS.edit} ${tripName}`;
}

/** "Elimina Estate": accessible name of the delete button of a trip card. */
export function deleteTripLabel(tripName: string): string {
  return `${COMMON_LABELS.delete} ${tripName}`;
}

// ---------------------------------------------------------------------------------------
// Trip page
// ---------------------------------------------------------------------------------------

/** Header, loading and error states of the trip page. */
export const TRIP_DETAIL_LABELS = {
  back: 'Tutti i viaggi',
  loading: 'Caricamento viaggio',
  notFound: 'Viaggio non trovato.',
  loadError: 'Impossibile caricare il viaggio.',
} as const;

/** "Totale / Per adulto" price toggle of the trip page and the price hint of a card. */
export const PRICE_MODE_LABELS = {
  toggle: 'Visualizzazione prezzi',
  total: 'Totale',
  perAdult: 'Per adulto',
  totalHint: 'totale',
  perAdultHint: 'a persona',
} as const;

/** Controls to browse the destinations of a trip (grouping, sort, filters). */
export const ENTRY_BROWSE_LABELS = {
  /** Accessible name of the filter / display controls (settings, not entries). */
  controls: 'Impostazioni di visualizzazione',
  grouping: 'Raggruppa',
  groupNone: 'Nessuno',
  groupMonth: 'Per mese',
  groupYear: 'Per anno',
  sort: 'Ordina per',
  sortDate: 'Data di partenza',
  sortPrice: 'Prezzo a persona (dal più basso)',
  search: 'Cerca destinazione',
  searchPlaceholder: 'Città, aeroporto, note…',
  clearSearch: 'Cancella ricerca',
  from: 'Dal',
  to: 'Al',
  resetRange: 'Azzera',
  resetRangeLabel: 'Azzera intervallo di date',
  invalidDate: COMMON_LABELS.invalidDate,
  noResults: 'Nessuna opzione trovata',
  resetFilters: 'Azzera filtri',
} as const;

/** "3 di 8 opzioni": result count (entries) while a filter is active. */
export function filteredDestinationsLabel(shown: number, total: number): string {
  return `${shown} di ${optionsLabel(total)}`;
}

/**
 * "febbraio 2027 · 2 destinazioni · 3 opzioni": heading of a month or year section,
 * counted as the trip summary (see tripSummaryLabel).
 */
export function entryGroupHeading(label: string, destinations: number, options: number): string {
  return `${label} · ${destinationsAndOptionsLabel(destinations, options)}`;
}

/**
 * "Bari → Bucarest · Solo andata · dicembre 2026": a route group, i.e. the options of
 * one route and journey type in one month (carousel of the trip page, exports).
 */
export function routeGroupTitle(
  origin: string,
  destination: string,
  journey: string,
  month: string,
): string {
  return `${origin} → ${destination} · ${journey} · ${month}`;
}

/** "Opzione 2 di 3": one option of a route group (carousel slide, export block). */
export function optionLabel(index: number, count: number): string {
  return `Opzione ${index + 1} di ${count}`;
}

/** Carousel of the options of a route group (trip page). */
export const CAROUSEL_LABELS = {
  /** aria-roledescription of the carousel and of its slides. */
  carousel: 'carosello',
  slide: 'opzione',
  previous: 'Opzione precedente',
  next: 'Opzione successiva',
  pager: 'Scegli l’opzione',
} as const;

/** "Bari → Bucarest · Solo andata · dicembre 2026 · 3 opzioni": name of a carousel. */
export function routeCarouselLabel(title: string, count: number): string {
  return `${title} · ${optionsLabel(count)}`;
}

// ---------------------------------------------------------------------------------------
// Destinations (TripEntry in the data model)
// ---------------------------------------------------------------------------------------

/**
 * UI wording for the items a trip contains (TripEntry in the data model). In the UI a
 * single entry (one date and price proposal) is an "opzione"; "destinazioni" are the
 * distinct origin -> destination routes, which the section lists (see countDestinations).
 */
export const DESTINATION_LABELS = {
  sectionTitle: 'Destinazioni',
  add: 'Aggiungi opzione',
  createTitle: 'Nuova opzione',
  editTitle: 'Modifica opzione',
  delete: 'Elimina opzione',
  empty: 'Ancora nessuna opzione in questo viaggio.',
  addFirst: 'Aggiungi la prima opzione',
  added: 'Opzione aggiunta',
  updated: 'Opzione aggiornata',
  deleted: 'Opzione eliminata',
  deleteConfirmTitle: 'Eliminare l’opzione?',
} as const;

/** "1 destinazione" / "N destinazioni": distinct routes, never entries. */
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

/** Texts of a destination card. */
export const ENTRY_CARD_LABELS = {
  /** After the departure date of a destination without return date. */
  oneWaySuffix: '· solo andata',
  openLink: 'Apri link',
} as const;

/** Accessible name of the tag group on a destination card. */
export const DESTINATION_TAGS_LABEL = 'Caratteristiche';

/** Journey type of a destination, used as accessible label and tooltip of the route arrow. */
export const JOURNEY_LABELS = {
  roundTrip: 'Andata e ritorno',
  oneWay: 'Solo andata',
} as const;

/** Flight connection of a destination, shown as a tag on its card. */
export const CONNECTION_LABELS = {
  direct: 'Diretto',
  'with-stops': 'Con scali',
} as const;

/**
 * Connection tag of a one-way destination: "Diretto", "1 scalo", "2 scali", or "Con
 * scali" when the stopovers are not listed.
 */
export function connectionTagLabel(direct: boolean, stopovers: number): string {
  if (direct) {
    return CONNECTION_LABELS.direct;
  }
  return stopovers > 0 ? stopoversLabel(stopovers) : CONNECTION_LABELS['with-stops'];
}

/** Per-leg connection tags of a round-trip destination. */
export const LEG_CONNECTION_LABELS = {
  outbound: { direct: 'Andata diretta', 'with-stops': 'Andata con scali' },
  inbound: { direct: 'Ritorno diretto', 'with-stops': 'Ritorno con scali' },
} as const;

/**
 * Connection tag of one leg of a round trip: "Andata diretta", "Ritorno · 1 scalo", or
 * "Andata con scali" when the stopovers are not listed.
 */
export function legConnectionTagLabel(
  leg: keyof typeof LEG_CONNECTION_LABELS,
  direct: boolean,
  stopovers: number,
): string {
  if (direct) {
    return LEG_CONNECTION_LABELS[leg].direct;
  }
  return stopovers > 0
    ? `${FLIGHT_LABELS[leg]} · ${stopoversLabel(stopovers)}`
    : LEG_CONNECTION_LABELS[leg]['with-stops'];
}

/** "Da BRI a PRG": accessible name of a route line (airport codes joined by dots). */
export function routeLineLabel(from: string, to: string): string {
  return `Da ${from} a ${to}`;
}

export const BAGGAGE_LABELS: Record<BaggageOption, string> = {
  none: 'Nessun bagaglio',
  'carry-on': 'Bagaglio a mano',
  checked: 'Bagaglio da stiva',
  both: 'Bagaglio a mano e da stiva',
};

/** Fields and validation messages of the destination form (legs: see FLIGHT_LABELS). */
export const ENTRY_FORM_LABELS = {
  origin: 'Partenza da',
  destination: 'Destinazione',
  departureDate: 'Data di andata',
  departureDateRequired: 'La data di andata è obbligatoria',
  returnDate: 'Data di ritorno (facoltativa)',
  returnBeforeDeparture: "Il ritorno non può precedere l'andata",
  totalPrice: 'Prezzo totale',
  totalPriceHint: 'Totale per tutti gli adulti del viaggio',
  /** Label of the price field while it is typed per adult. */
  perAdultPrice: 'Prezzo per adulto',
  perAdultPriceHint: 'Prezzo di un adulto: il totale è calcolato per tutti gli adulti',
  /** Accessible name of the "Totale / Per adulto" toggle next to the price field. */
  priceEntryMode: 'Inserisci il prezzo come',
  priceRequired: 'Il prezzo è obbligatorio',
  priceNegative: 'Il prezzo non può essere negativo',
  baggage: 'Bagaglio',
  link: 'Link',
  linkPlaceholder: 'https://…',
  linkInvalid: 'Inserisci un indirizzo valido (http:// o https://)',
  notes: COMMON_LABELS.notes,
} as const;

/**
 * "= 99,99 € totale" / "= 33,33 € a persona": live hint under the price field with the
 * other value. `amount` is already formatted.
 */
export function equivalentPriceLabel(amount: string, mode: 'total' | 'per-adult'): string {
  return `= ${amount} ${mode === 'total' ? PRICE_MODE_LABELS.totalHint : PRICE_MODE_LABELS.perAdultHint}`;
}

// ---------------------------------------------------------------------------------------
// Flight legs and stopovers
// ---------------------------------------------------------------------------------------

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

/** "arrivo +1": arrival on another day, next to a leg's total duration in the form. */
export function arrivalOffsetLabel(offset: string): string {
  return `arrivo ${offset}`;
}

/** "1 scalo" / "2 scali". */
export function stopoversLabel(count: number): string {
  return count === 1 ? '1 scalo' : `${count} scali`;
}

// ---------------------------------------------------------------------------------------
// Airports
// ---------------------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------------------
// Exported documents (PDF and Word)
// ---------------------------------------------------------------------------------------

/** Fixed wording of the exported PDF and Word documents. */
export const EXPORT_DOCUMENT_LABELS = {
  /** Title of a document with several trips (one trip: its name). */
  severalTripsTitle: 'Viaggi',
  /** File name part for several trips: travel-organizer_viaggi_2026-12-09.pdf. */
  severalTripsSlug: 'viaggi',
  /** File name part when a trip name has no usable characters. */
  fallbackSlug: 'viaggio',
  status: COMMON_LABELS.status,
  adults: TRIP_FORM_LABELS.adults,
  notes: COMMON_LABELS.notes,
  summary: 'Riepilogo',
  noDestinations: 'Nessuna destinazione.',
  leg: 'Volo',
  date: 'Data',
  route: 'Tratta',
  journey: 'Tipo',
  departureDate: 'Andata',
  returnDate: 'Ritorno',
  baggage: ENTRY_FORM_LABELS.baggage,
  totalPrice: ENTRY_FORM_LABELS.totalPrice,
  pricePerAdult: 'Prezzo per adulto',
  link: ENTRY_FORM_LABELS.link,
  times: 'Orari',
  connection: 'Collegamento',
  totalDuration: FLIGHT_LABELS.totalDuration,
  stopover: FLIGHT_LABELS.stopover,
  stopoverAirport: 'Aeroporto',
  stopoverArrival: 'Arrivo',
  stopoverDeparture: FLIGHT_LABELS.stopoverDeparture,
  layover: FLIGHT_LABELS.layover,
  /** A non-direct leg whose stopovers were not entered. */
  unknownStopovers: 'Con scali (non indicati)',
  /** Footer of every PDF page. */
  page: 'Pagina',
  pageOf: 'di',
} as const;

/** "Generato il 9 dicembre 2026 alle 12:39". */
export function generatedAtLabel(date: string, time: string): string {
  return `Generato il ${date} alle ${time}`;
}

/** "Pagina 2 di 5": footer of the PDF pages. */
export function pageLabel(page: number, pages: number): string {
  return `${EXPORT_DOCUMENT_LABELS.page} ${page} ${EXPORT_DOCUMENT_LABELS.pageOf} ${pages}`;
}

/** Wording of the "applied filters" line that opens a partial export. */
export const EXPORT_FILTER_LABELS = {
  prefix: 'Filtri applicati: ',
  separator: '; ',
  /** Status filter of the trip list: "stato: Organizzato". */
  status: 'stato: ',
} as const;

/** "ricerca «praga»". */
export function searchFilterLabel(query: string): string {
  return `ricerca «${query}»`;
}

/** "dal 01/02/2027 al 28/02/2027", "dal 01/02/2027", "fino al 28/02/2027". */
export function dateRangeFilterLabel(from: string | null, to: string | null): string {
  if (from && to) {
    return `dal ${from} al ${to}`;
  }
  return from ? `dal ${from}` : `fino al ${to}`;
}

// ---------------------------------------------------------------------------------------
// JSON backup and import
// ---------------------------------------------------------------------------------------

/** Why a backup file cannot be imported (the first problem found is shown). */
export const BACKUP_ERROR_LABELS = {
  tooLarge: 'Il file è troppo grande per essere un backup.',
  unreadable: 'Impossibile leggere il file.',
  notJson: 'Il file non è un JSON valido.',
  wrongApp: 'Il file non è un backup di Travel Organizer.',
  noTrips: 'Il backup non contiene viaggi.',
  invalidContent: 'Contenuto non valido',
  // Problems, completed by their location (see backupProblemMessage).
  version: 'versione mancante o non valida',
  exportedAt: 'data di esportazione non valida',
  trips: 'elenco dei viaggi mancante',
  object: 'dati mancanti o non validi',
  id: 'identificativo mancante',
  timestamps: 'date di creazione o modifica non valide',
  name: 'nome mancante',
  status: 'stato non valido',
  adults: 'numero di adulti non valido (intero, almeno 1)',
  notes: 'note non valide',
  entries: 'elenco delle opzioni mancante',
  airport: 'aeroporto non valido (codice IATA e fuso orario)',
  sameAirport: 'partenza e destinazione coincidono',
  departureDate: 'data di andata non valida (aaaa-mm-gg)',
  returnDate: 'data di ritorno non valida o precedente all’andata',
  leg: 'volo non valido (orari hh:mm, scali solo se non diretto)',
  inboundMismatch: 'volo di ritorno presente senza data di ritorno, o viceversa',
  legTimes: 'orari dei voli non coerenti (il ritorno deve partire dopo l’arrivo dell’andata)',
  price: 'prezzo non valido (numero non negativo)',
  baggage: 'bagaglio non valido',
  link: 'link non valido (http:// o https://)',
  tripTooLarge: 'viaggio troppo grande per essere salvato',
} as const;

/** "Viaggio 2 («Lisbona»)": where a problem is, inside a backup. */
export function backupTripLocation(index: number, name: unknown): string {
  return typeof name === 'string' && name.trim()
    ? `Viaggio ${index + 1} («${name.trim()}»)`
    : `Viaggio ${index + 1}`;
}

/** "opzione 3": an entry of a trip in a backup. */
export function backupEntryLocation(index: number): string {
  return `opzione ${index + 1}`;
}

/**
 * "Contenuto non valido: Viaggio 2 («Lisbona»), opzione 3: data di andata non
 * valida (aaaa-mm-gg)." The location is left out for problems of the whole file.
 */
export function backupProblemMessage(location: string[], problem: string): string {
  const where = location.length ? `${location.join(', ')}: ` : '';
  return `${BACKUP_ERROR_LABELS.invalidContent}: ${where}${problem}.`;
}

/** "Versione del backup non supportata (2). Aggiorna l'app e riprova." */
export function unsupportedBackupVersionMessage(version: number): string {
  return `Versione del backup non supportata (${version}). Aggiorna l’app e riprova.`;
}

// ---------------------------------------------------------------------------------------
// Export, backup and selection (UI)
// ---------------------------------------------------------------------------------------

/** "1 viaggio" / "N viaggi". */
export function tripsLabel(count: number): string {
  return count === 1 ? '1 viaggio' : `${count} viaggi`;
}

/** Export menus of the trip page and of the selection. */
export const EXPORT_LABELS = {
  menu: 'Esporta',
  pdf: 'PDF',
  docx: 'Word (.docx)',
  /** JSON is always complete: it ignores filters and grouping. */
  jsonTrip: 'JSON (viaggio completo)',
  jsonTrips: 'JSON (viaggi completi)',
  noDestinations: 'Nessuna opzione da esportare',
  generating: 'Generazione del file in corso',
  failed: 'Impossibile generare il file. Riprova.',
} as const;

/** "Includerà solo le 3 opzioni filtrate": hint of PDF / Word while filters are active. */
export function filteredExportHint(count: number): string {
  return count === 1
    ? 'Includerà solo l’opzione filtrata'
    : `Includerà solo le ${count} opzioni filtrate`;
}

/** "Backup" menu of the trip list and the import flow. */
export const BACKUP_LABELS = {
  menu: 'Backup',
  full: 'Backup completo (JSON)',
  import: 'Importa backup',
  fileInput: 'File di backup da importare',
  importTitle: 'Importare il backup?',
  importConfirm: 'Importa',
  importing: 'Importazione in corso',
  noneImported: 'Nessun viaggio importato.',
} as const;

/** "2 viaggi, 5 opzioni. Verranno aggiunti come nuovi viaggi: …" (options: entries). */
export function importPreviewMessage(trips: number, options: number): string {
  return (
    `${tripsLabel(trips)}, ${optionsLabel(options)}. ` +
    'Verranno aggiunti come nuovi viaggi: quelli già presenti non verranno modificati.'
  );
}

/** "3 viaggi importati" / "2 viaggi importati, 1 non importato: «Praga»". */
export function importResultMessage(imported: number, failed: readonly string[]): string {
  const done = imported === 1 ? '1 viaggio importato' : `${imported} viaggi importati`;
  return failed.length ? `${done}, ${notDoneLabel(failed, 'importato', 'importati')}` : done;
}

/** "3 viaggi eliminati" / "2 viaggi eliminati, 1 non eliminato: «Praga»". */
export function deleteResultMessage(deleted: number, failed: readonly string[]): string {
  const done = deleted === 1 ? '1 viaggio eliminato' : `${deleted} viaggi eliminati`;
  return failed.length ? `${done}, ${notDoneLabel(failed, 'eliminato', 'eliminati')}` : done;
}

function notDoneLabel(names: readonly string[], singular: string, plural: string): string {
  const list = names.map((name) => `«${name}»`).join(', ');
  return `${names.length} non ${names.length === 1 ? singular : plural}: ${list}`;
}

/** Selection mode of the trip list. */
export const SELECTION_LABELS = {
  start: 'Seleziona',
  stop: 'Fine selezione',
  toolbar: 'Azioni sui viaggi selezionati',
  selectAll: 'Seleziona tutti',
  exportAndDelete: 'Esporta e cancella',
  nothingSelected: 'Seleziona almeno un viaggio',
} as const;

/** "1 viaggio selezionato" / "3 viaggi selezionati". */
export function selectedTripsLabel(count: number): string {
  return count === 1 ? '1 viaggio selezionato' : `${count} viaggi selezionati`;
}

/** "Seleziona Lisbona": accessible name of a trip card's checkbox. */
export function selectTripLabel(tripName: string): string {
  return `${SELECTION_LABELS.start} ${tripName}`;
}

/** "Esporta e cancella" dialog: choose the format, save the file, then confirm. */
export const EXPORT_DELETE_LABELS = {
  format: 'Formato del file',
  chooseFormat:
    'Scegli il formato del file con i viaggi selezionati (tutte le opzioni). ' +
    'Nulla verrà eliminato prima della tua conferma.',
  jsonHint: 'Il JSON si può reimportare con “Importa backup”.',
  export: 'Esporta',
  generating: EXPORT_LABELS.generating,
  savedPrompt:
    'File pronto. Controlla di averlo salvato: i viaggi eliminati non si possono recuperare.',
  exportAgain: 'Esporta di nuovo',
} as const;

/** "Esporta e cancella 3 viaggi": title of the dialog. */
export function exportDeleteTitle(count: number): string {
  return `${SELECTION_LABELS.exportAndDelete} ${tripsLabel(count)}`;
}

/** "Ho salvato il file: elimina 3 viaggi": the only button that deletes. */
export function confirmExportDeleteLabel(count: number): string {
  return `Ho salvato il file: elimina ${tripsLabel(count)}`;
}
