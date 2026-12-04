import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideItalianDates } from '../../../core/i18n/italian-dates';
import type { TripEntry, TripEntryDraft } from '../../../core/models/trip.model';
import { EntryFormDialog, type EntryFormDialogData } from './entry-form-dialog';

registerLocaleData(localeIt);

const ENTRY: TripEntry = {
  id: 'e1',
  origin: 'Bari',
  destination: 'Lisbona',
  departureDate: '2026-05-10',
  returnDate: '2026-05-17',
  totalPrice: 300,
  direct: true,
  baggage: 'carry-on',
};

describe('EntryFormDialog', () => {
  let fixture: ComponentFixture<EntryFormDialog>;
  let dialogRef: { close: ReturnType<typeof vi.fn>; disableClose: boolean };
  let save: ReturnType<typeof vi.fn<(draft: TripEntryDraft) => Promise<TripEntry>>>;

  function setup(entry?: TripEntry): void {
    dialogRef = { close: vi.fn(), disableClose: false };
    save = vi.fn<(draft: TripEntryDraft) => Promise<TripEntry>>();
    const data: EntryFormDialogData = { entry, save };
    TestBed.configureTestingModule({
      imports: [EntryFormDialog],
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        provideItalianDates(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(EntryFormDialog);
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const saveButton = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const errors = () => [...el().querySelectorAll('mat-error')].map((e) => e.textContent?.trim());
  const fieldOf = (name: string) =>
    el().querySelector(`[formcontrolname="${name}"]`)!.closest('mat-form-field')!;

  function type(name: string, value: string): void {
    const input = el().querySelector<HTMLInputElement>(`input[formcontrolname="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function fillValid(): void {
    type('origin', 'Bari');
    type('destination', 'Lisbona');
    type('departureDate', '10/05/2026');
    type('totalPrice', '300');
  }

  it('shows the "destinazione" title', () => {
    setup();
    expect(el().querySelector('h2')?.textContent).toContain('Nuova destinazione');
  });

  it('disables Save until all required fields are valid', () => {
    setup();
    expect(saveButton().disabled).toBe(true);

    fillValid();
    expect(saveButton().disabled).toBe(false);

    type('link', 'example.com');
    expect(saveButton().disabled).toBe(true);
    expect(errors()).toEqual(['Inserisci un indirizzo valido (http:// o https://)']);

    type('link', 'https://example.com');
    expect(saveButton().disabled).toBe(false);
  });

  it('marks required fields with an asterisk', () => {
    setup();
    const requiredLabels = [...el().querySelectorAll('mat-form-field')]
      .filter((field) => field.querySelector('.mat-mdc-form-field-required-marker'))
      .map((field) => field.querySelector('mat-label')?.textContent?.trim());
    expect(requiredLabels).toEqual([
      'Partenza da',
      'Destinazione',
      'Data di andata',
      'Prezzo totale',
    ]);
  });

  it('shows the date range error on the return date field', () => {
    setup();
    fillValid();
    type('returnDate', '01/05/2026');

    expect(saveButton().disabled).toBe(true);
    expect(fieldOf('returnDate').querySelector('mat-error')?.textContent).toContain(
      "Il ritorno non può precedere l'andata",
    );
    expect(fieldOf('departureDate').querySelector('mat-error')).toBeNull();
  });

  it('reveals the date range error when only the departure date is edited', () => {
    setup(ENTRY);
    expect(saveButton().disabled).toBe(false);

    type('departureDate', '20/05/2026');

    expect(saveButton().disabled).toBe(true);
    expect(fieldOf('returnDate').querySelector('mat-error')?.textContent).toContain(
      "Il ritorno non può precedere l'andata",
    );
  });

  it('does not save an invalid form on implicit submission (Enter)', () => {
    setup();
    type('origin', 'Bari');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(save).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(errors()).toContain('La destinazione è obbligatoria');
  });

  it('disables Save while saving and closes with the saved entry', async () => {
    setup();
    let resolve!: (entry: TripEntry) => void;
    save.mockReturnValue(new Promise<TripEntry>((r) => (resolve = r)));
    fillValid();

    saveButton().click();
    fixture.detectChanges();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ origin: 'Bari', departureDate: '2026-05-10', totalPrice: 300 }),
    );
    expect(saveButton().disabled).toBe(true);

    resolve(ENTRY);
    await fixture.whenStable();
    expect(dialogRef.close).toHaveBeenCalledWith(ENTRY);
  });
});
