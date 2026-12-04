import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { Trip, TripDraft } from '../../../core/models/trip.model';
import { TripFormDialogComponent, type TripFormDialogData } from './trip-form-dialog.component';
import { TRIP_FORM_LABELS } from '../../../shared/labels.constants';

const TRIP: Trip = {
  id: 't1',
  name: 'Lisbona',
  status: 'to-organize',
  adults: 2,
  entries: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('TripFormDialogComponent', () => {
  let fixture: ComponentFixture<TripFormDialogComponent>;
  let dialogRef: { close: ReturnType<typeof vi.fn>; disableClose: boolean };
  let save: ReturnType<typeof vi.fn<(draft: TripDraft) => Promise<Trip>>>;

  function setup(trip?: Trip): void {
    dialogRef = { close: vi.fn(), disableClose: false };
    save = vi.fn<(draft: TripDraft) => Promise<Trip>>();
    const data: TripFormDialogData = { trip, save };
    TestBed.configureTestingModule({
      imports: [TripFormDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(TripFormDialogComponent);
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const saveButton = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const errors = () => [...el().querySelectorAll('mat-error')].map((e) => e.textContent?.trim());

  function type(name: string, value: string): void {
    const input = el().querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('disables Save for a new trip until the required name is filled', () => {
    setup();
    expect(saveButton().disabled).toBe(true);

    type('name', 'Lisbona');
    expect(saveButton().disabled).toBe(false);

    type('name', '   ');
    expect(saveButton().disabled).toBe(true);
  });

  it('marks required fields with an asterisk', () => {
    setup();
    const requiredLabels = [...el().querySelectorAll('mat-form-field')]
      .filter((field) => field.querySelector('.mat-mdc-form-field-required-marker'))
      .map((field) => field.querySelector('mat-label')?.textContent?.trim());
    expect(requiredLabels).toEqual([TRIP_FORM_LABELS.name, TRIP_FORM_LABELS.adults]);
  });

  it('shows errors only once a field is edited, explaining the disabled button', () => {
    setup();
    expect(errors()).toEqual([]);

    type('name', 'x');
    type('name', '');
    expect(errors()).toEqual([TRIP_FORM_LABELS.nameRequired]);

    type('name', 'Lisbona');
    type('adults', '1.5');
    expect(saveButton().disabled).toBe(true);
    expect(errors()).toEqual([TRIP_FORM_LABELS.adultsInteger]);

    type('adults', '0');
    expect(errors()).toEqual([TRIP_FORM_LABELS.adultsMin]);
  });

  it('enables Save for a valid existing trip', () => {
    setup(TRIP);
    expect(saveButton().disabled).toBe(false);
  });

  it('does not save an invalid form on implicit submission (Enter)', () => {
    setup();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(save).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(errors()).toEqual([TRIP_FORM_LABELS.nameRequired]);
  });

  it('disables Save while saving and closes with the saved trip', async () => {
    setup();
    let resolve!: (trip: Trip) => void;
    save.mockReturnValue(new Promise<Trip>((r) => (resolve = r)));
    type('name', ' Lisbona ');

    saveButton().click();
    fixture.detectChanges();
    expect(save).toHaveBeenCalledWith({
      name: 'Lisbona',
      status: 'to-organize',
      adults: 1,
      notes: undefined,
    });
    expect(saveButton().disabled).toBe(true);
    expect(dialogRef.disableClose).toBe(true);

    // A second submit while saving is ignored.
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(save).toHaveBeenCalledTimes(1);

    resolve(TRIP);
    await fixture.whenStable();
    expect(dialogRef.close).toHaveBeenCalledWith(TRIP);
  });

  it('re-enables Save and stays open when the save fails', async () => {
    setup(TRIP);
    save.mockRejectedValue(new Error('boom'));

    saveButton().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(dialogRef.disableClose).toBe(false);
    expect(saveButton().disabled).toBe(false);
  });
});
