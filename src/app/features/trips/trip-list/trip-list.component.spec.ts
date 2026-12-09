import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { InMemoryTripRepository } from '../../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../../core/data/trip.repository';
import { TEST_AIRPORTS } from '../../../core/airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../../../core/models/test-entries.fixture';
import type { FlightLeg, Trip, TripEntry, TripStatus } from '../../../core/models/trip.model';
import { STORAGE_PREFIX } from '../../../core/utils/stored-choice.util';
import { TripActionsService } from '../trip-actions.service';
import { deliveredText, fakeExport } from '../export/export-fakes.fixture';
import { TripExportService } from '../export/trip-export.service';
import { ENTRY_GROUPING_KEY } from '../../../core/models/entry-filters.util';
import { TRIP_LIST_STATUS_KEY, TripListComponent } from './trip-list.component';
import {
  BACKUP_LABELS,
  confirmExportDeleteLabel,
  exportDeleteTitle,
  SELECTION_LABELS,
  selectedTripsLabel,
  selectTripLabel,
  TRIP_LIST_LABELS,
  TRIP_STATUS_FILTER_LABELS,
} from '../../../shared/labels.constants';

function trip(name: string, status: TripStatus, updatedAt: string, notes?: string): Trip {
  return {
    id: name.toLowerCase(),
    name,
    status,
    adults: 2,
    notes,
    entries: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt,
  };
}

// Most recently updated first, as the store lists them.
const TRIPS = [
  trip('Lisbona', 'to-organize', '2026-03-01T00:00:00.000Z', 'Pastéis de nata'),
  trip('Praga', 'organized', '2026-02-01T00:00:00.000Z'),
  trip('Atene', 'archived', '2026-01-01T00:00:00.000Z'),
];

const STATUS_KEY = `${STORAGE_PREFIX}${TRIP_LIST_STATUS_KEY}`;

describe('TripListComponent', () => {
  let fixture: ComponentFixture<TripListComponent>;
  let exportFake: ReturnType<typeof fakeExport>;
  let repository: InMemoryTripRepository;

  beforeEach(() => {
    localStorage.clear();
    exportFake = fakeExport();
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => n.remove()));

  async function render(trips: Trip[] = TRIPS): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [TripListComponent],
      providers: [
        provideRouter([]),
        TripActionsService,
        TripExportService,
        ...exportFake.providers,
        {
          provide: TRIP_REPOSITORY,
          useFactory: () => (repository = new InMemoryTripRepository(trips)),
        },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    fixture = TestBed.createComponent(TripListComponent);
    await settle();
    return el();
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const text = (node: Element | null | undefined) =>
    node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const names = () => [...el().querySelectorAll('mat-card-title')].map(text);
  const chip = (filter: string) =>
    el().querySelector<HTMLElement>(`mat-chip-option[data-filter="${filter}"]`)!;
  const selectedChips = () =>
    [...el().querySelectorAll('mat-chip-option')].filter((c) =>
      c.classList.contains('mat-mdc-chip-selected'),
    );

  async function pickStatus(filter: string): Promise<void> {
    chip(filter).querySelector<HTMLElement>('.mdc-evolution-chip__action--primary')!.click();
    await settle();
  }

  async function search(query: string): Promise<void> {
    const input = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  it('hides archived trips by default ("Attivi")', async () => {
    await render();
    expect(names()).toEqual(['Lisbona', 'Praga']);
    expect(selectedChips().map(text)).toEqual([TRIP_STATUS_FILTER_LABELS.active]);
  });

  it('filters by status and remembers the choice', async () => {
    await render();

    await pickStatus('archived');
    expect(names()).toEqual(['Atene']);
    expect(localStorage.getItem(STATUS_KEY)).toBe('archived');

    await pickStatus('organized');
    expect(names()).toEqual(['Praga']);

    await pickStatus('to-organize');
    expect(names()).toEqual(['Lisbona']);

    await pickStatus('all');
    expect(names()).toEqual(['Lisbona', 'Praga', 'Atene']);
  });

  it('keeps the current filter when its chip is clicked again', async () => {
    await render();
    await pickStatus('active');
    expect(selectedChips().map(text)).toEqual([TRIP_STATUS_FILTER_LABELS.active]);
    expect(names()).toEqual(['Lisbona', 'Praga']);
  });

  it('starts from the stored status filter; ignores an unknown stored value', async () => {
    localStorage.setItem(STATUS_KEY, 'all');
    await render();
    expect(names()).toEqual(['Lisbona', 'Praga', 'Atene']);

    fixture.destroy();
    TestBed.resetTestingModule();
    localStorage.setItem(STATUS_KEY, 'deleted');
    await render();
    expect(names()).toEqual(['Lisbona', 'Praga']);
  });

  it('labels the search field and the status filter', async () => {
    await render();
    expect(text(el().querySelector('.filters mat-label'))).toBe(TRIP_LIST_LABELS.search);
    expect(el().querySelector('mat-chip-listbox')!.getAttribute('aria-label')).toBe(
      TRIP_LIST_LABELS.statusFilter,
    );
    expect([...el().querySelectorAll('mat-chip-option')].map(text)).toEqual([
      TRIP_STATUS_FILTER_LABELS.active,
      TRIP_STATUS_FILTER_LABELS['to-organize'],
      TRIP_STATUS_FILTER_LABELS.organized,
      TRIP_STATUS_FILTER_LABELS.archived,
      TRIP_STATUS_FILTER_LABELS.all,
    ]);
  });

  it('searches name and notes (accent-insensitive) within the status filter', async () => {
    await render();

    await search('PASTEIS');
    expect(names()).toEqual(['Lisbona']);

    await search('praga atene');
    expect(names()).toEqual(['Praga']); // Atene is archived

    await pickStatus('all');
    expect(names()).toEqual(['Praga', 'Atene']);
    expect(localStorage.getItem(STATUS_KEY)).toBe('all');
    expect(Object.keys(localStorage)).toEqual([STATUS_KEY]); // the search is not stored
  });

  it('clears the search with its button', async () => {
    await render();
    await search('praga');
    el().querySelector<HTMLButtonElement>('button[aria-label="Cancella ricerca"]')!.click();
    await settle();
    expect(names()).toEqual(['Lisbona', 'Praga']);
  });

  it('shows "no matches" with a button that shows every trip', async () => {
    await render();
    await search('nowhere');

    expect(names()).toEqual([]);
    expect(text(el().querySelector('.no-results p'))).toBe(TRIP_LIST_LABELS.noMatches);

    el().querySelector<HTMLButtonElement>('.no-results button')!.click();
    await settle();
    expect(names()).toEqual(['Lisbona', 'Praga', 'Atene']);
    expect(el().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
  });

  it('shows "no matches" when only archived trips exist', async () => {
    await render([TRIPS[2]]);
    expect(names()).toEqual([]);
    expect(el().querySelector('.no-results')).not.toBeNull();
  });

  it('shows "no trips yet", without filters, when there are no trips', async () => {
    await render([]);
    expect(el().querySelector('.filters')).toBeNull();
    expect(el().querySelector('.no-results')).toBeNull();
    expect(text(el().querySelector('.message'))).toBe(TRIP_LIST_LABELS.noTrips);
  });

  it('invites to create the first trip from the empty state', async () => {
    await render([]);
    const createTrip = vi
      .spyOn(TestBed.inject(TripActionsService), 'createTrip')
      .mockResolvedValue(undefined);
    const cta = el().querySelector<HTMLButtonElement>('.empty-state [data-action="create-first"]')!;

    expect(text(cta)).toContain(TRIP_LIST_LABELS.createFirst);
    cta.click();
    expect(createTrip).toHaveBeenCalled();
  });

  describe('selection mode', () => {
    const button = (action: string) =>
      el().querySelector<HTMLButtonElement>(`button[data-action="${action}"]`);
    const checkbox = (name: string) =>
      el().querySelector<HTMLInputElement>(
        `mat-checkbox input[aria-label="${selectTripLabel(name)}"]`,
      );
    const selectedCount = () => text(el().querySelector('.selection-count'));

    async function click(target: HTMLElement | null): Promise<void> {
      target!.click();
      await settle();
    }

    async function exportSelectionAs(format: string): Promise<void> {
      await click(button('export-selection'));
      await click(
        document.querySelector<HTMLElement>(`.mat-mdc-menu-panel [data-format="${format}"]`),
      );
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
    }

    it('shows a checkbox on each visible trip, and disabled actions with nothing selected', async () => {
      await render();
      expect(el().querySelector('mat-checkbox')).toBeNull();

      await click(button('select'));
      expect(el().querySelectorAll('mat-checkbox')).toHaveLength(2);
      expect(selectedCount()).toBe(selectedTripsLabel(0));
      expect(button('export-selection')!.disabled).toBe(true);
      expect(button('export-delete')!.disabled).toBe(true);
      expect(text(el().querySelector('.selection-hint'))).toBe(SELECTION_LABELS.nothingSelected);

      await click(checkbox('Praga'));
      expect(selectedCount()).toBe(selectedTripsLabel(1));
      expect(button('export-selection')!.disabled).toBe(false);
      expect(button('export-delete')!.disabled).toBe(false);
    });

    it('"Seleziona tutti" selects only the visible trips', async () => {
      await render();
      await click(button('select'));
      await click(button('select-all'));
      expect(selectedCount()).toBe(selectedTripsLabel(2)); // Atene is archived, hidden
      expect(button('select-all')!.disabled).toBe(true);

      await search('lisbona');
      await click(button('select-all'));
      expect(selectedCount()).toBe(selectedTripsLabel(1));
    });

    it('drops the trips hidden by a new search or status filter from the selection', async () => {
      await render();
      await click(button('select'));
      await click(button('select-all'));

      await search('praga');
      expect(selectedCount()).toBe(selectedTripsLabel(1));
      await search('');
      expect(selectedCount()).toBe(selectedTripsLabel(1)); // Lisbona does not come back
      expect(checkbox('Lisbona')!.checked).toBe(false);
      expect(checkbox('Praga')!.checked).toBe(true);

      await pickStatus('to-organize');
      expect(selectedCount()).toBe(selectedTripsLabel(0));
    });

    it('clears the selection when leaving selection mode', async () => {
      await render();
      await click(button('select'));
      await click(button('select-all'));
      expect(text(button('select'))).toContain(SELECTION_LABELS.stop);
      await click(button('select'));
      expect(el().querySelector('mat-checkbox')).toBeNull();
      await click(button('select'));
      expect(selectedCount()).toBe(selectedTripsLabel(0));
    });

    it('exports ONE document with the selected trips, complete, grouped as stored; deletes nothing', async () => {
      localStorage.setItem(`${STORAGE_PREFIX}${ENTRY_GROUPING_KEY}`, 'year');
      const withEntries: Trip = {
        ...TRIPS[1],
        entries: [
          { ...testEntryDraft(), id: 'a' },
          { ...testEntryDraft({ departureDate: '2027-01-02', returnDate: '2027-01-05' }), id: 'b' },
        ],
      };
      await render([TRIPS[0], withEntries, TRIPS[2]]);
      await click(button('select'));
      await click(button('select-all'));
      await exportSelectionAs('pdf');

      const [doc] = exportFake.documents;
      expect(doc.trips.map((t) => t.name)).toEqual(['Lisbona', 'Praga']);
      expect(doc.trips[1].counters.options).toBe(2);
      expect(doc.trips[1].groups.map((g) => g.heading)).toEqual([
        '2026 · 1 destinazione · 1 opzione',
        '2027 · 1 destinazione · 1 opzione',
      ]);
      expect(doc.filters).toBe('Filtri applicati: stato: Attivi');
      expect(exportFake.delivered[0].name).toMatch(/^travel-organizer_viaggi_.*\.pdf$/);
      expect((await repository.getAll()).map((t) => t.id).sort()).toEqual([
        'atene',
        'lisbona',
        'praga',
      ]);
    });

    it('exports the selected trips as complete JSON', async () => {
      await render();
      await click(button('select'));
      await click(checkbox('Lisbona'));
      await exportSelectionAs('json');
      const backup = JSON.parse(await deliveredText(exportFake.delivered[0]));
      expect(backup.trips.map((t: Trip) => t.id)).toEqual(['lisbona']);
      expect(exportFake.delivered[0].name).toMatch(/^travel-organizer_lisbona_.*\.json$/);
    });
  });

  describe('export and delete', () => {
    const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!;

    async function step(selector: string): Promise<void> {
      button(selector).click();
      for (let i = 0; i < 3; i++) {
        await settle();
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    it('deletes the selected trips only after the explicit confirmation, then leaves selection mode', async () => {
      await render();
      await step('button[data-action="select"]');
      await step('mat-checkbox input[aria-label="' + selectTripLabel('Praga') + '"]');
      await step('button[data-action="export-delete"]');
      expect(text(document.querySelector('mat-dialog-container h2'))).toBe(exportDeleteTitle(1));

      await step('mat-dialog-container button[data-action="export"]');
      expect(exportFake.delivered).toHaveLength(1);
      expect(names()).toEqual(['Lisbona', 'Praga']);
      expect(text(button('button[data-action="confirm-delete"]'))).toBe(
        confirmExportDeleteLabel(1),
      );

      await step('button[data-action="confirm-delete"]');
      expect(names()).toEqual(['Lisbona']);
      expect((await repository.getAll()).map((t) => t.id).sort()).toEqual(['atene', 'lisbona']);
      expect(el().querySelector('mat-checkbox')).toBeNull();
    });
  });

  describe('backup menu', () => {
    const backupItem = (which: string) =>
      document.querySelector<HTMLButtonElement>(`.mat-mdc-menu-panel [data-backup="${which}"]`)!;

    async function openBackupMenu(): Promise<void> {
      el().querySelector<HTMLButtonElement>('button[data-action="backup"]')!.click();
      await settle();
    }

    it('"Backup completo" saves every trip, ignoring search, status filter and selection', async () => {
      await render();
      await search('praga');
      await openBackupMenu();
      expect(text(backupItem('full'))).toContain(BACKUP_LABELS.full);
      backupItem('full').click();
      await settle();
      await new Promise((resolve) => setTimeout(resolve));

      const backup = JSON.parse(await deliveredText(exportFake.delivered[0]));
      expect(backup.trips.map((t: Trip) => t.id).sort()).toEqual(['atene', 'lisbona', 'praga']);
    });

    it('offers the import even without trips, and imports the picked file', async () => {
      await render([]);
      const importBackup = vi
        .spyOn(TestBed.inject(TripExportService), 'importBackup')
        .mockResolvedValue(0);
      await openBackupMenu();
      expect(backupItem('full').disabled).toBe(true);
      expect(text(backupItem('import'))).toContain(BACKUP_LABELS.import);

      const input = el().querySelector<HTMLInputElement>('input[type="file"]')!;
      const click = vi.spyOn(input, 'click').mockImplementation(() => undefined);
      backupItem('import').click();
      expect(click).toHaveBeenCalled();

      const file = new File(['{}'], 'backup.json', { type: 'application/json' });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle();
      expect(importBackup).toHaveBeenCalledWith(file);
    });
  });

  describe('trip summary on the cards', () => {
    const legWithStops = (count: number): FlightLeg => ({
      ...testLeg('07:00', '15:00'),
      direct: false,
      stopovers: Array.from({ length: count }, () => ({
        airport: TEST_AIRPORTS.ZRH,
        arrivalTime: '10:00',
        departureTime: '11:00',
      })),
    });
    const entry = (id: string, overrides: Partial<TripEntry> = {}): TripEntry => ({
      ...testEntryDraft(),
      id,
      ...overrides,
    });
    const subtitle = (name: string) =>
      text(
        [...el().querySelectorAll('mat-card')]
          .find((card) => text(card.querySelector('mat-card-title')) === name)
          ?.querySelector('mat-card-subtitle'),
      );

    it('shows routes, options and stopovers ("2 destinazioni · 3 opzioni · 2 scali")', async () => {
      await render([
        {
          ...TRIPS[0],
          entries: [
            entry('a', { outbound: legWithStops(1), inbound: legWithStops(1) }),
            entry('b'),
            entry('c', {
              destination: TEST_AIRPORTS.LHR,
              returnDate: undefined,
              inbound: undefined,
            }),
          ],
        },
      ]);
      // a and b are two options of the same route (BRI -> PRG), c another destination.
      expect(subtitle('Lisbona')).toBe('2 adulti · 2 destinazioni · 3 opzioni · 2 scali');
    });

    it('uses the singular "1 scalo"', async () => {
      await render([{ ...TRIPS[0], entries: [entry('a', { outbound: legWithStops(1) })] }]);
      expect(subtitle('Lisbona')).toBe('2 adulti · 1 destinazione · 1 opzione · 1 scalo');
    });

    it('hides the stopovers when there are none (direct or unknown stops)', async () => {
      await render([
        { ...TRIPS[0], entries: [entry('a'), entry('b', { outbound: legWithStops(0) })] },
        TRIPS[1],
      ]);
      expect(subtitle('Lisbona')).toBe('2 adulti · 1 destinazione · 2 opzioni');
      expect(subtitle('Praga')).toBe('2 adulti · 0 destinazioni · 0 opzioni');
    });
  });
});
