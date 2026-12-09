import { inject, Injectable, Injector, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { ExportRequest } from '../../../core/export/export-document.model';
import { buildExportDocument } from '../../../core/export/export-document.util';
import {
  EXPORT_MIME_TYPES,
  exportFileName,
  type ExportFormat,
  tripsFileSlug,
} from '../../../core/export/export-file-name.util';
import { EXPORT_RENDERERS } from '../../../core/export/export-renderers.token';
import { FileDeliveryService } from '../../../core/export/file-delivery.service';
import type { DeliveryOutcome } from '../../../core/export/file-delivery.util';
import {
  BACKUP_MAX_FILE_BYTES,
  createBackup,
  parseBackup,
  serializeBackup,
} from '../../../core/export/trip-backup.util';
import { toIsoDate } from '../../../core/utils/iso-date.util';
import type { Trip } from '../../../core/models/trip.model';
import { UserFacingError } from '../../../core/models/user-facing-error.model';
import { TripStore } from '../../../core/state/trip.store';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import {
  BACKUP_ERROR_LABELS,
  BACKUP_LABELS,
  COMMON_LABELS,
  deleteResultMessage,
  EXPORT_LABELS,
  importPreviewMessage,
  importResultMessage,
} from '../../../shared/labels.constants';
import {
  ExportDeleteDialogComponent,
  type ExportDeleteDialogData,
} from './export-delete-dialog/export-delete-dialog.component';

/** A PDF or Word document, or a JSON backup of complete trips. */
export type ExportSource =
  | { kind: 'document'; request: ExportRequest; format: 'pdf' | 'docx' }
  | { kind: 'backup'; trips: readonly Trip[] };

/** Outcome of "Esporta e cancella". */
export interface ExportDeleteResult {
  deleted: string[];
  failed: string[];
}

/**
 * Export, backup and import workflows of the trip pages. Files are generated in the
 * browser and handed to the user (share sheet or download): they are never uploaded
 * nor stored in Firestore.
 *
 * Provided on the trips route, so its dialogs see the route injector.
 */
@Injectable()
export class TripExportService {
  private readonly store = inject(TripStore);
  private readonly renderers = inject(EXPORT_RENDERERS);
  private readonly delivery = inject(FileDeliveryService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  private readonly _busy = signal(false);
  /** True while a file is generated or a backup imported: export actions are disabled. */
  readonly busy = this._busy.asReadonly();

  /**
   * Generates the file and hands it to the user. Resolves to the delivery outcome, or
   * null when nothing was delivered: nothing to export, or a failure (reported with
   * the usual error snack bar).
   */
  async export(source: ExportSource): Promise<DeliveryOutcome | null> {
    if (this._busy()) {
      return null;
    }
    this._busy.set(true);
    try {
      const file = await this.generate(source);
      return file ? await this.delivery.deliver(file.blob, file.name) : null;
    } catch (e) {
      this.reportFailure(e, EXPORT_LABELS.failed);
      return null;
    } finally {
      this._busy.set(false);
    }
  }

  /**
   * "Esporta e cancella": the dialog generates and delivers ONE file with the trips
   * (complete: every destination), then asks for an explicit confirmation. Only that
   * confirmation deletes, one trip at a time; any other way of closing the dialog
   * deletes nothing, and so does a failed export.
   */
  async exportAndDelete(
    request: Extract<ExportRequest, { scope: 'trips' }>,
  ): Promise<ExportDeleteResult> {
    const trips = [...request.trips];
    const data: ExportDeleteDialogData = {
      names: trips.map((trip) => trip.name),
      exportFile: async (format: ExportFormat) => {
        const outcome = await this.export(
          format === 'json'
            ? { kind: 'backup', trips }
            : { kind: 'document', request: { ...request, trips }, format },
        );
        return outcome === 'shared' || outcome === 'downloaded';
      },
    };
    const ref = this.dialog.open<ExportDeleteDialogComponent, ExportDeleteDialogData, boolean>(
      ExportDeleteDialogComponent,
      { data, injector: this.injector, width: '560px', maxWidth: '95vw' },
    );
    const result: ExportDeleteResult = { deleted: [], failed: [] };
    if ((await firstValueFrom(ref.afterClosed())) !== true) {
      return result;
    }

    this._busy.set(true);
    try {
      for (const trip of trips) {
        try {
          await this.store.deleteTrip(trip.id);
          result.deleted.push(trip.id);
        } catch (e) {
          console.error(e);
          result.failed.push(trip.name);
        }
      }
    } finally {
      this._busy.set(false);
    }
    this.snackBar.open(
      deleteResultMessage(result.deleted.length, result.failed),
      result.failed.length ? COMMON_LABELS.close : undefined,
      { duration: result.failed.length ? 8000 : 3000 },
    );
    return result;
  }

  /**
   * Imports a backup file: validates ALL of it first (nothing is written for an
   * invalid file), shows a preview to confirm, then creates every trip as a new trip,
   * one at a time, and reports how many were imported and which failed. Resolves to
   * the number of imported trips.
   */
  async importBackup(file: File): Promise<number> {
    if (file.size > BACKUP_MAX_FILE_BYTES) {
      this.showError(BACKUP_ERROR_LABELS.tooLarge);
      return 0;
    }
    let text: string;
    try {
      text = await file.text();
    } catch (e) {
      this.reportFailure(e, BACKUP_ERROR_LABELS.unreadable);
      return 0;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      this.showError(parsed.error);
      return 0;
    }
    const destinations = parsed.trips.reduce((sum, item) => sum + item.entries.length, 0);
    const confirmed = await confirm(this.dialog, {
      title: BACKUP_LABELS.importTitle,
      message: importPreviewMessage(parsed.trips.length, destinations),
      confirmLabel: BACKUP_LABELS.importConfirm,
    });
    if (!confirmed) {
      return 0;
    }

    let imported = 0;
    const failed: string[] = [];
    let lastError: unknown;
    this._busy.set(true);
    try {
      for (const item of parsed.trips) {
        try {
          await this.store.importTrip(item);
          imported++;
        } catch (e) {
          console.error(e);
          lastError = e;
          failed.push(item.trip.name);
        }
      }
    } finally {
      this._busy.set(false);
    }
    if (!imported) {
      const reason = lastError instanceof UserFacingError ? ` ${lastError.message}` : '';
      this.showError(`${BACKUP_LABELS.noneImported}${reason}`);
    } else {
      this.snackBar.open(
        importResultMessage(imported, failed),
        failed.length ? COMMON_LABELS.close : undefined,
        { duration: failed.length ? 8000 : 3000 },
      );
    }
    return imported;
  }

  private async generate(source: ExportSource): Promise<{ blob: Blob; name: string } | null> {
    if (source.kind === 'backup') {
      if (!source.trips.length) {
        return null;
      }
      const now = new Date();
      const blob = new Blob([serializeBackup(createBackup(source.trips, now))], {
        type: EXPORT_MIME_TYPES.json,
      });
      return { blob, name: exportFileName(tripsFileSlug(source.trips), toIsoDate(now), 'json') };
    }
    const doc = buildExportDocument(source.request);
    if (!doc) {
      return null;
    }
    const blob = await this.renderers[source.format](doc);
    return { blob, name: exportFileName(doc.fileSlug, doc.generatedOn, source.format) };
  }

  private reportFailure(error: unknown, fallback: string): void {
    console.error(error);
    this.showError(error instanceof UserFacingError ? error.message : fallback);
  }

  private showError(message: string): void {
    this.snackBar.open(message, COMMON_LABELS.close, { duration: 8000 });
  }
}
