import {
  accountMenuLabel,
  arrivalOffsetLabel,
  BACKUP_ERROR_LABELS,
  backupEntryLocation,
  backupProblemMessage,
  backupTripLocation,
  unsupportedBackupVersionMessage,
  dateRangeFilterLabel,
  generatedAtLabel,
  pageLabel,
  searchFilterLabel,
  deleteTripLabel,
  editTripLabel,
  deleteDestinationLabel,
  deleteDestinationMessage,
  deleteTripMessage,
  destinationsLabel,
  editDestinationLabel,
  stopoversLabel,
  tripSummaryLabel,
  entryGroupHeading,
  DESTINATION_LABELS,
  ENTRY_BROWSE_LABELS,
  EXPORT_LABELS,
  filteredDestinationsLabel,
  filteredExportHint,
  importPreviewMessage,
  optionLabel,
  routeGroupTitle,
  routeCarouselLabel,
  themeToggleLabel,
  connectionTagLabel,
  legConnectionTagLabel,
  routeLineLabel,
} from './labels.constants';

describe('destination labels', () => {
  it('uses singular and plural forms of "destinazione"', () => {
    expect(destinationsLabel(0)).toBe('0 destinazioni');
    expect(destinationsLabel(1)).toBe('1 destinazione');
    expect(destinationsLabel(3)).toBe('3 destinazioni');
  });

  it('names the destination in button labels and confirmation messages', () => {
    expect(editDestinationLabel('Bari', 'Lisbona')).toBe('Modifica opzione Bari → Lisbona');
    expect(deleteDestinationLabel('Bari', 'Lisbona')).toBe('Elimina opzione Bari → Lisbona');
    expect(deleteDestinationMessage('Bari', 'Lisbona')).toBe(
      'Bari → Lisbona verrà eliminata definitivamente.',
    );
    expect(deleteTripMessage('Estate')).toBe(
      '"Estate" e tutte le sue opzioni verranno eliminati definitivamente.',
    );
  });
});

describe('trip summary labels', () => {
  it('uses singular and plural forms of "scalo"', () => {
    expect(stopoversLabel(1)).toBe('1 scalo');
    expect(stopoversLabel(2)).toBe('2 scali');
  });

  it('adds the stopovers to the destinations, and hides them when there are none', () => {
    expect(tripSummaryLabel(2, 5, 2)).toBe('2 destinazioni · 5 opzioni · 2 scali');
    expect(tripSummaryLabel(1, 1, 1)).toBe('1 destinazione · 1 opzione · 1 scalo');
    expect(tripSummaryLabel(1, 2, 0)).toBe('1 destinazione · 2 opzioni');
    expect(tripSummaryLabel(0, 0, 0)).toBe('0 destinazioni · 0 opzioni');
  });
});

describe('trip card and form labels', () => {
  it('names the trip in the card buttons', () => {
    expect(editTripLabel('Estate')).toBe('Modifica Estate');
    expect(deleteTripLabel('Estate')).toBe('Elimina Estate');
  });

  it('formats the arrival offset of a leg', () => {
    expect(arrivalOffsetLabel('+1')).toBe('arrivo +1');
  });
});

describe('account labels', () => {
  it('names the signed-in email on the account menu button', () => {
    expect(accountMenuLabel('anna@example.com')).toBe('Account: anna@example.com');
    expect(accountMenuLabel(null)).toBe('Account');
  });
});

describe('exported document labels', () => {
  it('dates the document and numbers its pages', () => {
    expect(generatedAtLabel('9 dicembre 2026', '12:39')).toBe(
      'Generato il 9 dicembre 2026 alle 12:39',
    );
    expect(pageLabel(2, 5)).toBe('Pagina 2 di 5');
  });

  it('describes the applied filters', () => {
    expect(searchFilterLabel('praga')).toBe('ricerca «praga»');
    expect(dateRangeFilterLabel('01/02/2027', '28/02/2027')).toBe('dal 01/02/2027 al 28/02/2027');
    expect(dateRangeFilterLabel('01/02/2027', null)).toBe('dal 01/02/2027');
    expect(dateRangeFilterLabel(null, '28/02/2027')).toBe('fino al 28/02/2027');
  });
});

describe('backup labels', () => {
  it('locates and explains the first problem of an invalid backup', () => {
    expect(
      backupProblemMessage(
        [backupTripLocation(1, ' Lisbona '), backupEntryLocation(2)],
        BACKUP_ERROR_LABELS.departureDate,
      ),
    ).toBe(
      'Contenuto non valido: Viaggio 2 («Lisbona»), opzione 3: data di andata non valida (aaaa-mm-gg).',
    );
    expect(backupTripLocation(0, 42)).toBe('Viaggio 1');
    expect(backupProblemMessage([], BACKUP_ERROR_LABELS.version)).toBe(
      'Contenuto non valido: versione mancante o non valida.',
    );
  });

  it('asks to update the app for a later backup version', () => {
    expect(unsupportedBackupVersionMessage(2)).toBe(
      'Versione del backup non supportata (2). Aggiorna l’app e riprova.',
    );
  });
});

describe('theme and tag labels', () => {
  it('says the current theme and the next one', () => {
    expect(themeToggleLabel('auto', 'light')).toBe('Tema: automatico. Passa al tema chiaro');
    expect(themeToggleLabel('dark', 'auto')).toBe('Tema: scuro. Passa al tema automatico');
  });

  it('labels connection tags with the stopover count', () => {
    expect(connectionTagLabel(true, 0)).toBe('Diretto');
    expect(connectionTagLabel(false, 1)).toBe('1 scalo');
    expect(connectionTagLabel(false, 2)).toBe('2 scali');
    expect(connectionTagLabel(false, 0)).toBe('Con scali');
    expect(legConnectionTagLabel('outbound', true, 0)).toBe('Andata diretta');
    expect(legConnectionTagLabel('inbound', false, 1)).toBe('Ritorno · 1 scalo');
    expect(legConnectionTagLabel('inbound', false, 0)).toBe('Ritorno con scali');
  });

  it('reads a route line', () => {
    expect(routeLineLabel('BRI', 'PRG')).toBe('Da BRI a PRG');
  });
});

describe('entries are "opzioni"', () => {
  it('counts filtered entries, export hints and import previews as options', () => {
    expect(filteredDestinationsLabel(3, 8)).toBe('3 di 8 opzioni');
    expect(filteredDestinationsLabel(1, 1)).toBe('1 di 1 opzione');
    expect(filteredExportHint(3)).toBe('Includerà solo le 3 opzioni filtrate');
    expect(filteredExportHint(1)).toBe('Includerà solo l’opzione filtrata');
    expect(importPreviewMessage(2, 5)).toMatch(/^2 viaggi, 5 opzioni\. /);
    expect(importPreviewMessage(1, 1)).toMatch(/^1 viaggio, 1 opzione\. /);
  });

  it('names a single entry "opzione" in actions, messages and empty states', () => {
    expect(DESTINATION_LABELS.add).toBe('Aggiungi opzione');
    expect(DESTINATION_LABELS.empty).toBe('Ancora nessuna opzione in questo viaggio.');
    expect(DESTINATION_LABELS.deleted).toBe('Opzione eliminata');
    expect(ENTRY_BROWSE_LABELS.noResults).toBe('Nessuna opzione trovata');
    // Settings, not entries: never "opzioni".
    expect(ENTRY_BROWSE_LABELS.controls).toBe('Impostazioni di visualizzazione');
    expect(EXPORT_LABELS.noDestinations).toBe('Nessuna opzione da esportare');
    // Routes keep "destinazioni".
    expect(DESTINATION_LABELS.sectionTitle).toBe('Destinazioni');
  });
});

describe('route groups and options', () => {
  it('names a route group, its options and its carousel', () => {
    const title = routeGroupTitle('Bari', 'Bucarest', 'Solo andata', 'dicembre 2026');
    expect(title).toBe('Bari → Bucarest · Solo andata · dicembre 2026');
    expect(optionLabel(0, 3)).toBe('Opzione 1 di 3');
    expect(routeCarouselLabel(title, 3)).toBe(
      'Bari → Bucarest · Solo andata · dicembre 2026 · 3 opzioni',
    );
  });

  it('counts destinations and options in section headings', () => {
    expect(entryGroupHeading('febbraio 2027', 2, 3)).toBe(
      'febbraio 2027 · 2 destinazioni · 3 opzioni',
    );
    expect(entryGroupHeading('2027', 1, 1)).toBe('2027 · 1 destinazione · 1 opzione');
  });
});
