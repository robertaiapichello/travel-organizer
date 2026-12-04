import { inject, Injectable, Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { Trip, TripDraft, TripEntry, TripEntryDraft } from '../../core/models/trip.model';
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
    const draft = await this.openTripForm({});
    return draft && this.attempt(() => this.store.createTrip(draft), 'Viaggio creato');
  }

  async editTrip(trip: Trip): Promise<Trip | undefined> {
    const draft = await this.openTripForm({ trip });
    return draft && this.attempt(() => this.store.updateTrip(trip.id, draft), 'Viaggio aggiornato');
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
    const draft = await this.openEntryForm({});
    return (
      draft && this.attempt(() => this.store.addEntry(trip.id, draft), DESTINATION_LABELS.added)
    );
  }

  async editEntry(trip: Trip, entry: TripEntry): Promise<TripEntry | undefined> {
    const draft = await this.openEntryForm({ entry });
    return (
      draft &&
      this.attempt(
        () => this.store.updateEntry(trip.id, entry.id, draft),
        DESTINATION_LABELS.updated,
      )
    );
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

  private openTripForm(data: TripFormDialogData): Promise<TripDraft | undefined> {
    const ref = this.dialog.open<TripFormDialog, TripFormDialogData, TripDraft>(TripFormDialog, {
      data,
      injector: this.injector,
      width: '560px',
      maxWidth: '95vw',
    });
    return firstValueFrom(ref.afterClosed());
  }

  private openEntryForm(data: EntryFormDialogData): Promise<TripEntryDraft | undefined> {
    const ref = this.dialog.open<EntryFormDialog, EntryFormDialogData, TripEntryDraft>(
      EntryFormDialog,
      { data, injector: this.injector, width: '640px', maxWidth: '95vw' },
    );
    return firstValueFrom(ref.afterClosed());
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
      console.error(e);
      this.snackBar.open('Operazione non riuscita. Riprova.', 'Chiudi', { duration: 5000 });
      return undefined;
    }
  }
}
