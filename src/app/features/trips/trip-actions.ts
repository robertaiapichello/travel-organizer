import { inject, Injectable, Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { Trip, TripEntry } from '../../core/models/trip.model';
import { TripStore } from '../../core/state/trip.store';
import { confirm } from '../../shared/confirm-dialog/confirm-dialog';
import {
  DESTINATION_LABELS,
  deleteDestinationMessage,
  deleteTripMessage,
} from '../../shared/labels';
import { EntryFormDialog, type EntryFormDialogData } from './entry-form-dialog/entry-form-dialog';
import { TripFormDialog, type TripFormDialogData } from './trip-form-dialog/trip-form-dialog';

/**
 * UI workflows shared by the trip pages: open a dialog, apply the result through
 * the store and report the outcome with a snack bar.
 *
 * Provided on the trips route, so dialogs are opened with the route injector and
 * can see route-level providers such as the Italian date adapter.
 */
@Injectable()
export class TripActions {
  private readonly store = inject(TripStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  async createTrip(): Promise<Trip | undefined> {
    const trip = await this.openTripForm({
      save: (draft) => this.saveFromDialog(() => this.store.createTrip(draft)),
    });
    return this.reportSaved(trip, 'Viaggio creato');
  }

  async editTrip(trip: Trip): Promise<Trip | undefined> {
    const saved = await this.openTripForm({
      trip,
      save: (draft) => this.saveFromDialog(() => this.store.updateTrip(trip.id, draft)),
    });
    return this.reportSaved(saved, 'Viaggio aggiornato');
  }

  /** Resolves to true when the trip has been deleted. */
  async deleteTrip(trip: Trip): Promise<boolean> {
    const confirmed = await confirm(this.dialog, {
      title: 'Eliminare il viaggio?',
      message: deleteTripMessage(trip.name),
      confirmLabel: 'Elimina',
    });
    if (!confirmed) {
      return false;
    }
    return (
      (await this.attempt(
        () => this.store.deleteTrip(trip.id).then(() => true),
        'Viaggio eliminato',
      )) ?? false
    );
  }

  async addEntry(trip: Trip): Promise<TripEntry | undefined> {
    const entry = await this.openEntryForm({
      save: (draft) => this.saveFromDialog(() => this.store.addEntry(trip.id, draft)),
    });
    return this.reportSaved(entry, DESTINATION_LABELS.added);
  }

  async editEntry(trip: Trip, entry: TripEntry): Promise<TripEntry | undefined> {
    const saved = await this.openEntryForm({
      entry,
      save: (draft) => this.saveFromDialog(() => this.store.updateEntry(trip.id, entry.id, draft)),
    });
    return this.reportSaved(saved, DESTINATION_LABELS.updated);
  }

  async removeEntry(trip: Trip, entry: TripEntry): Promise<void> {
    const confirmed = await confirm(this.dialog, {
      title: DESTINATION_LABELS.deleteConfirmTitle,
      message: deleteDestinationMessage(entry.origin, entry.destination),
      confirmLabel: 'Elimina',
    });
    if (confirmed) {
      await this.attempt(
        () => this.store.removeEntry(trip.id, entry.id),
        DESTINATION_LABELS.deleted,
      );
    }
  }

  /** Resolves to the saved trip, or undefined if the dialog was cancelled. */
  private openTripForm(data: TripFormDialogData): Promise<Trip | undefined> {
    const ref = this.dialog.open<TripFormDialog, TripFormDialogData, Trip>(TripFormDialog, {
      data,
      injector: this.injector,
      width: '560px',
      maxWidth: '95vw',
    });
    return firstValueFrom(ref.afterClosed());
  }

  /** Resolves to the saved entry, or undefined if the dialog was cancelled. */
  private openEntryForm(data: EntryFormDialogData): Promise<TripEntry | undefined> {
    const ref = this.dialog.open<EntryFormDialog, EntryFormDialogData, TripEntry>(EntryFormDialog, {
      data,
      injector: this.injector,
      width: '640px',
      maxWidth: '95vw',
    });
    return firstValueFrom(ref.afterClosed());
  }

  /**
   * Runs a save started from a form dialog. A failure is reported and rethrown,
   * so the dialog stays open with the user's input.
   */
  private async saveFromDialog<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (e) {
      this.reportFailure(e);
      throw e;
    }
  }

  private reportSaved<T>(result: T | undefined, successMessage: string): T | undefined {
    if (result !== undefined) {
      this.snackBar.open(successMessage, undefined, { duration: 2500 });
    }
    return result;
  }

  private async attempt<T>(
    operation: () => Promise<T>,
    successMessage: string,
  ): Promise<T | undefined> {
    try {
      const result = await operation();
      this.snackBar.open(successMessage, undefined, { duration: 2500 });
      return result;
    } catch (e) {
      this.reportFailure(e);
      return undefined;
    }
  }

  private reportFailure(error: unknown): void {
    console.error(error);
    this.snackBar.open('Operazione non riuscita. Riprova.', 'Chiudi', { duration: 5000 });
  }
}
