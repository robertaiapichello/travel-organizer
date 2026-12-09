import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { NO_ENTRY_FILTERS } from '../../../core/models/entry-filters.util';
import { InMemoryTripRepository } from '../../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../../core/data/trip.repository';
import { sampleTrips } from '../../../core/export/sample-export.fixture';
import { createBackup, serializeBackup } from '../../../core/export/trip-backup.util';
import type { Trip } from '../../../core/models/trip.model';
import { UserFacingError } from '../../../core/models/user-facing-error.model';
import { TripStore } from '../../../core/state/trip.store';
import {
  BACKUP_ERROR_LABELS,
  BACKUP_LABELS,
  COMMON_LABELS,
  confirmExportDeleteLabel,
  deleteResultMessage,
  EXPORT_DELETE_LABELS,
  EXPORT_LABELS,
  importPreviewMessage,
  importResultMessage,
} from '../../../shared/labels.constants';
import { deliveredText, fakeExport } from './export-fakes.fixture';
import { TripExportService } from './trip-export.service';

/** Lets dialogs, snack bars and pending promises settle. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const snackBarText = () =>
  document.querySelector('[matSnackBarLabel]')?.textContent?.trim() ?? null;
const dialogText = () =>
  document.querySelector('mat-dialog-container')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const dialogButton = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')].find(
    (b) => b.textContent?.trim() === text,
  );
const pressEsc = () =>
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
  );

describe('TripExportService', () => {
  let fake: ReturnType<typeof fakeExport>;
  let repository: InMemoryTripRepository;
  let trips: Trip[];

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    trips = sampleTrips();
    fake = fakeExport();
    repository = new InMemoryTripRepository(trips);
    TestBed.configureTestingModule({
      providers: [
        TripExportService,
        ...fake.providers,
        { provide: TRIP_REPOSITORY, useValue: repository },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    await TestBed.inject(TripStore).load();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove());
  });

  const service = () => TestBed.inject(TripExportService);
  const store = () => TestBed.inject(TripStore);

  describe('export', () => {
    it('renders the document and delivers it with its file name, busy meanwhile', async () => {
      const pending = service().export({
        kind: 'document',
        format: 'pdf',
        request: {
          scope: 'trip',
          trip: trips[1],
          filters: NO_ENTRY_FILTERS,
          grouping: 'none',
          sort: 'date',
        },
      });
      expect(service().busy()).toBe(true);

      await expect(pending).resolves.toBe('downloaded');
      expect(service().busy()).toBe(false);
      expect(fake.documents.map((d) => d.title)).toEqual(['Thailandia']);
      expect(fake.delivered[0].name).toMatch(
        /^travel-organizer_thailandia_\d{4}-\d{2}-\d{2}\.pdf$/,
      );
    });

    it('names a Word file of several trips "viaggi"', async () => {
      await service().export({
        kind: 'document',
        format: 'docx',
        request: {
          scope: 'trips',
          trips,
          filters: { query: '', status: 'all' },
          grouping: 'none',
          sort: 'date',
        },
      });
      expect(fake.delivered[0].name).toMatch(/^travel-organizer_viaggi_\d{4}-\d{2}-\d{2}\.docx$/);
      expect(fake.documents[0].trips).toHaveLength(3);
    });

    it('does nothing when the filters leave nothing to export', async () => {
      const outcome = await service().export({
        kind: 'document',
        format: 'pdf',
        request: {
          scope: 'trip',
          trip: trips[0],
          filters: { query: 'tokyo', from: null, to: null },
          grouping: 'none',
          sort: 'date',
        },
      });
      expect(outcome).toBeNull();
      expect(fake.documents).toEqual([]);
      expect(fake.delivered).toEqual([]);
    });

    it('JSON contains the complete trips, as a valid backup', async () => {
      await service().export({ kind: 'backup', trips: [trips[0]] });
      const [file] = fake.delivered;
      expect(file.name).toMatch(/^travel-organizer_citta-d-europa-praga-zurigo_[\d-]{10}\.json$/);
      expect(file.blob.type).toBe('application/json');
      const backup = JSON.parse(await deliveredText(file));
      expect(backup).toMatchObject({ app: 'travel-organizer', version: 1 });
      expect(backup.trips).toEqual([JSON.parse(JSON.stringify(trips[0]))]);
    });

    it('reports a generation failure with the error snack bar and delivers nothing', async () => {
      fake.failRendering(new Error('boom'));
      const outcome = await service().export({
        kind: 'document',
        format: 'pdf',
        request: {
          scope: 'trip',
          trip: trips[0],
          filters: NO_ENTRY_FILTERS,
          grouping: 'none',
          sort: 'date',
        },
      });
      await settle();
      expect(outcome).toBeNull();
      expect(snackBarText()).toBe(EXPORT_LABELS.failed);
      expect(fake.delivered).toEqual([]);
      expect(service().busy()).toBe(false);
    });

    it('treats a dismissed share sheet as a cancellation, without any message', async () => {
      fake.deliverWith('cancelled');
      const outcome = await service().export({ kind: 'backup', trips });
      await settle();
      expect(outcome).toBe('cancelled');
      expect(snackBarText()).toBeNull();
    });
  });

  describe('exportAndDelete', () => {
    const request = () => ({
      scope: 'trips' as const,
      trips: trips.slice(0, 2),
      filters: { query: '', status: 'all' as const },
      grouping: 'none' as const,
      sort: 'date' as const,
    });

    /** Opens the dialog; the pending result is wrapped, so awaiting this does not wait for it. */
    async function open() {
      const result = service().exportAndDelete(request());
      await settle();
      return { result };
    }

    async function exportAs(format: 'pdf' | 'docx' | 'json'): Promise<void> {
      document.querySelector<HTMLElement>(`mat-radio-button[value="${format}"] input`)!.click();
      await settle();
      document.querySelector<HTMLButtonElement>('button[data-action="export"]')!.click();
      await settle();
    }

    const remainingIds = async () => (await repository.getAll()).map((t) => t.id).sort();
    const confirmButton = () =>
      document.querySelector<HTMLButtonElement>('button[data-action="confirm-delete"]');

    it('deletes nothing when cancelled before exporting', async () => {
      const { result } = await open();
      dialogButton(COMMON_LABELS.cancel)!.click();
      await settle();
      await expect(result).resolves.toEqual({ deleted: [], failed: [] });
      expect(await remainingIds()).toEqual(['bangkok', 'praga', 'vuoto']);
      expect(fake.delivered).toEqual([]);
    });

    it('exports ONE file with every selected trip, and never deletes before the confirmation', async () => {
      const { result } = await open();
      await exportAs('pdf');

      expect(fake.delivered).toHaveLength(1);
      expect(fake.documents[0].trips.map((t) => t.name)).toEqual([trips[0].name, 'Thailandia']);
      // All destinations: the PDF of "Esporta e cancella" is never filtered.
      expect(fake.documents[0].trips[0].counters.options).toBe(3);
      expect(dialogText()).toContain(EXPORT_DELETE_LABELS.savedPrompt);
      expect(confirmButton()!.textContent!.trim()).toBe(confirmExportDeleteLabel(2));
      expect(await remainingIds()).toEqual(['bangkok', 'praga', 'vuoto']);

      confirmButton()!.click();
      await settle();
      await expect(result).resolves.toEqual({ deleted: ['praga', 'bangkok'], failed: [] });
      expect(await remainingIds()).toEqual(['vuoto']);
      expect(
        store()
          .trips()
          .map((t) => t.id),
      ).toEqual(['vuoto']);
      expect(snackBarText()).toBe(deleteResultMessage(2, []));
    });

    for (const [how, close] of [
      ['Annulla', () => dialogButton(COMMON_LABELS.cancel)!.click()],
      ['Esc', pressEsc],
      [
        'a backdrop click',
        () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(),
      ],
    ] as const) {
      it(`deletes nothing when the dialog is closed with ${how} after the export`, async () => {
        const { result } = await open();
        await exportAs('json');
        expect(fake.delivered).toHaveLength(1);

        close();
        await settle();
        await expect(result).resolves.toEqual({ deleted: [], failed: [] });
        expect(await remainingIds()).toEqual(['bangkok', 'praga', 'vuoto']);
      });
    }

    it('JSON of "Esporta e cancella" holds the complete selected trips', async () => {
      const { result } = await open();
      await exportAs('json');
      const backup = JSON.parse(await deliveredText(fake.delivered[0]));
      expect(backup.trips).toEqual(JSON.parse(JSON.stringify(trips.slice(0, 2))));
      dialogButton(COMMON_LABELS.cancel)!.click();
      await result;
    });

    it('deletes nothing and offers no confirmation when generating the file fails', async () => {
      fake.failRendering(new Error('boom'));
      const { result } = await open();
      await exportAs('docx');

      expect(snackBarText()).toBe(EXPORT_LABELS.failed);
      expect(confirmButton()).toBeNull();
      expect(document.querySelector('button[data-action="export"]')).not.toBeNull();
      pressEsc();
      await settle();
      await expect(result).resolves.toEqual({ deleted: [], failed: [] });
      expect(await remainingIds()).toEqual(['bangkok', 'praga', 'vuoto']);
    });

    it('deletes nothing and offers no confirmation when delivering the file fails', async () => {
      fake.deliverWith(new Error('download blocked'));
      const { result } = await open();
      await exportAs('json');

      expect(snackBarText()).toBe(EXPORT_LABELS.failed);
      expect(confirmButton()).toBeNull();
      expect(document.querySelector('button[data-action="export"]')).not.toBeNull();
      pressEsc();
      await settle();
      await expect(result).resolves.toEqual({ deleted: [], failed: [] });
      expect(await remainingIds()).toEqual(['bangkok', 'praga', 'vuoto']);
    });

    it('stays on the format step when the share sheet is dismissed', async () => {
      fake.deliverWith('cancelled');
      const { result } = await open();
      await exportAs('pdf');
      expect(confirmButton()).toBeNull();
      expect(snackBarText()).toBeNull();
      dialogButton(COMMON_LABELS.cancel)!.click();
      await expect(result).resolves.toEqual({ deleted: [], failed: [] });
    });

    it('deletes one trip at a time and reports a partial failure', async () => {
      const remove = vi.spyOn(repository, 'delete');
      remove.mockImplementationOnce(async () => {
        throw new Error('permission-denied');
      });
      const { result } = await open();
      await exportAs('json');
      confirmButton()!.click();
      await settle();

      await expect(result).resolves.toEqual({ deleted: ['bangkok'], failed: [trips[0].name] });
      expect(remove.mock.calls.map(([id]) => id)).toEqual(['praga', 'bangkok']);
      expect(await remainingIds()).toEqual(['praga', 'vuoto']);
      expect(snackBarText()).toBe(deleteResultMessage(1, [trips[0].name]));
    });
  });

  describe('importBackup', () => {
    const backupFile = (content: string, name = 'backup.json') =>
      new File([content], name, { type: 'application/json' });
    const validBackup = () => serializeBackup(createBackup(trips.slice(0, 2)));

    /** Starts the import; the pending result is wrapped, so awaiting this does not wait for it. */
    async function startImport(file: File) {
      const result = service().importBackup(file);
      await settle();
      return { result };
    }

    it('shows the first problem of an invalid file and opens no dialog', async () => {
      const { result } = await startImport(backupFile('{ nope'));
      await expect(result).resolves.toBe(0);
      expect(snackBarText()).toBe(BACKUP_ERROR_LABELS.notJson);
      expect(document.querySelector('mat-dialog-container')).toBeNull();
      expect(await repository.getAll()).toHaveLength(3);
    });

    it('refuses a backup of another version', async () => {
      const text = JSON.stringify({ ...JSON.parse(validBackup()), version: 7 });
      await startImport(backupFile(text));
      expect(snackBarText()).toContain('(7)');
    });

    it('imports nothing when the preview is cancelled', async () => {
      const { result } = await startImport(backupFile(validBackup()));
      expect(dialogText()).toContain(importPreviewMessage(2, 4));
      dialogButton(COMMON_LABELS.cancel)!.click();
      await settle();
      await expect(result).resolves.toBe(0);
      expect(await repository.getAll()).toHaveLength(3);
    });

    it('creates every trip as a NEW trip after the confirmation', async () => {
      const { result } = await startImport(backupFile(validBackup()));
      dialogButton(BACKUP_LABELS.importConfirm)!.click();
      await settle();

      await expect(result).resolves.toBe(2);
      const all = await repository.getAll();
      expect(all).toHaveLength(5);
      const imported = all.filter((t) => !['praga', 'bangkok', 'vuoto'].includes(t.id));
      expect(imported.map((t) => t.name).sort()).toEqual([trips[0].name, 'Thailandia'].sort());
      expect(imported.flatMap((t) => t.entries.map((e) => e.id))).not.toContain('via-zurigo');
      expect(snackBarText()).toBe(importResultMessage(2, []));
    });

    it('reports which trips could not be imported', async () => {
      const save = vi.spyOn(repository, 'save');
      save.mockImplementationOnce(async () => {
        throw new UserFacingError('Troppo grande');
      });
      const { result } = await startImport(backupFile(validBackup()));
      dialogButton(BACKUP_LABELS.importConfirm)!.click();
      await settle();

      await expect(result).resolves.toBe(1);
      expect(snackBarText()).toBe(importResultMessage(1, [trips[0].name]));
    });

    it('says when no trip could be imported, with the reason', async () => {
      vi.spyOn(repository, 'save').mockImplementation(async () => {
        throw new UserFacingError('Viaggio troppo grande.');
      });
      const { result } = await startImport(backupFile(validBackup()));
      dialogButton(BACKUP_LABELS.importConfirm)!.click();
      await settle();
      await expect(result).resolves.toBe(0);
      expect(snackBarText()).toBe(`${BACKUP_LABELS.noneImported} Viaggio troppo grande.`);
    });
  });
});
