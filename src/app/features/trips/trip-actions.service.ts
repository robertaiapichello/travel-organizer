import { inject, Injectable, Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import type { Trip, TripDraft, TripEntry, TripEntryDraft } from '../../core/models/trip.model';
import { UserFacingError } from '../../core/models/user-facing-error.model';
import { TripStore } from '../../core/state/trip.store';
import { confirm } from '../../shared/confirm-dialog/confirm-dialog.component';
import {
  COMMON_LABELS,
  DESTINATION_LABELS,
  deleteDestinationMessage,
  deleteTripMessage,
  TRIP_LABELS,
} from '../../shared/labels.constants';
import {
  EntryFormDialogComponent,
  type EntryFormDialogData,
} from './entry-form-dialog/entry-form-dialog.component';
import {
  TripFormDialogComponent,
  type TripFormDialogData,
} from './trip-form-dialog/trip-form-dialog.component';

/**
 * UI workflows shared by the trip pages: open a dialog, apply the result through
 * the store and report the outcome with a snack bar.
 *
 * Provided on the trips route, so dialogs are opened with the route injector and
 * can see route-level providers such as the Italian date adapter.
 */
@Injectable()
export class TripActionsService {
  private readonly store = inject(TripStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  async createTrip(): Promise<Trip | undefined> {
    const { save, saved } = this.dialogSave(
      (draft: TripDraft) => this.store.createTrip(draft),
      TRIP_LABELS.created,
    );
    await this.openTripForm({ save });
    return saved();
  }

  async editTrip(trip: Trip): Promise<Trip | undefined> {
    const { save, saved } = this.dialogSave(
      (draft: TripDraft) => this.store.updateTrip(trip.id, draft),
      TRIP_LABELS.updated,
    );
    await this.openTripForm({ trip, save });
    return saved();
  }

  /** Resolves to true when the trip has been deleted. */
  async deleteTrip(trip: Trip): Promise<boolean> {
    const confirmed = await confirm(this.dialog, {
      title: TRIP_LABELS.deleteConfirmTitle,
      message: deleteTripMessage(trip.name),
      confirmLabel: COMMON_LABELS.delete,
    });
    if (!confirmed) {
      return false;
    }
    return (
      (await this.attempt(
        () => this.store.deleteTrip(trip.id).then(() => true),
        TRIP_LABELS.deleted,
      )) ?? false
    );
  }

  async addEntry(trip: Trip): Promise<TripEntry | undefined> {
    const { save, saved } = this.dialogSave(
      (draft: TripEntryDraft) => this.store.addEntry(trip.id, draft),
      DESTINATION_LABELS.added,
    );
    await this.openEntryForm({ adults: trip.adults, save });
    return saved();
  }

  async editEntry(trip: Trip, entry: TripEntry): Promise<TripEntry | undefined> {
    const { save, saved } = this.dialogSave(
      (draft: TripEntryDraft) => this.store.updateEntry(trip.id, entry.id, draft),
      DESTINATION_LABELS.updated,
    );
    await this.openEntryForm({ entry, adults: trip.adults, save });
    return saved();
  }

  async removeEntry(trip: Trip, entry: TripEntry): Promise<void> {
    const confirmed = await confirm(this.dialog, {
      title: DESTINATION_LABELS.deleteConfirmTitle,
      message: deleteDestinationMessage(entry.origin.iata, entry.destination.iata),
      confirmLabel: COMMON_LABELS.delete,
    });
    if (confirmed) {
      await this.attempt(
        () => this.store.removeEntry(trip.id, entry.id),
        DESTINATION_LABELS.deleted,
      );
    }
  }

  /** Resolves when the dialog has closed, however it was closed. */
  private async openTripForm(data: TripFormDialogData): Promise<void> {
    const ref = this.dialog.open(TripFormDialogComponent, {
      data,
      injector: this.injector,
      width: '560px',
      maxWidth: '95vw',
    });
    await firstValueFrom(ref.afterClosed());
  }

  /** Resolves when the dialog has closed, however it was closed. */
  private async openEntryForm(data: EntryFormDialogData): Promise<void> {
    const ref = this.dialog.open(EntryFormDialogComponent, {
      data,
      injector: this.injector,
      width: '640px',
      maxWidth: '95vw',
    });
    await firstValueFrom(ref.afterClosed());
  }

  /**
   * Builds the `save` callback of a form dialog. The outcome is decided here, by the
   * store call, never by how the dialog closes: the success snackbar appears only
   * after `persist` resolves, and `saved()` is the persisted value, or undefined when
   * nothing was saved (Annulla, Esc, backdrop click). A failure is reported and
   * rethrown, so the dialog stays open with the user's input.
   */
  private dialogSave<D, T>(persist: (draft: D) => Promise<T>, successMessage: string) {
    let saved: T | undefined;
    const save = async (draft: D): Promise<T> => {
      try {
        saved = await persist(draft);
      } catch (e) {
        this.reportFailure(e);
        throw e;
      }
      this.snackBar.open(successMessage, undefined, { duration: 2500 });
      return saved;
    };
    return { save, saved: () => saved };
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
    const message =
      error instanceof UserFacingError ? error.message : COMMON_LABELS.operationFailed;
    this.snackBar.open(message, COMMON_LABELS.close, { duration: 5000 });
  }
}
