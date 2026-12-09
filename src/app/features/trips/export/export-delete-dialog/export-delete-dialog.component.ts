import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import type { ExportFormat } from '../../../../core/export/export-file-name.util';
import {
  COMMON_LABELS,
  confirmExportDeleteLabel,
  EXPORT_DELETE_LABELS,
  EXPORT_LABELS,
  exportDeleteTitle,
} from '../../../../shared/labels.constants';

export interface ExportDeleteDialogData {
  /** Names of the trips that will be deleted. */
  names: string[];
  /**
   * Generates and delivers ONE file with every trip; resolves to true once the file
   * reached the user (shared or downloaded), false when it did not (share sheet
   * dismissed, generation failed: the failure is reported by the caller).
   */
  exportFile: (format: ExportFormat) => Promise<boolean>;
}

/**
 * "Esporta e cancella": choose a format, generate and deliver the file, then confirm
 * the deletion in a SECOND explicit step. The dialog closes with `true` only through
 * the "Ho salvato il file: elimina N viaggi" button; Annulla, Esc and a backdrop click
 * close it with no result, and nothing is deleted.
 */
@Component({
  selector: 'app-export-delete-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, MatProgressBarModule, MatRadioModule],
  templateUrl: './export-delete-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportDeleteDialogComponent {
  protected readonly data = inject<ExportDeleteDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<ExportDeleteDialogComponent, boolean>>(MatDialogRef);

  protected readonly labels = EXPORT_DELETE_LABELS;
  protected readonly exportLabels = EXPORT_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly title = exportDeleteTitle(this.data.names.length);
  protected readonly confirmLabel = confirmExportDeleteLabel(this.data.names.length);

  protected readonly format = signal<ExportFormat>('json');
  protected readonly step = signal<'choose' | 'exporting' | 'confirm'>('choose');

  protected async exportFile(): Promise<void> {
    this.step.set('exporting');
    let delivered = false;
    try {
      delivered = await this.data.exportFile(this.format());
    } finally {
      this.step.set(delivered ? 'confirm' : 'choose');
    }
  }

  protected confirmDeletion(): void {
    this.dialogRef.close(true);
  }
}
