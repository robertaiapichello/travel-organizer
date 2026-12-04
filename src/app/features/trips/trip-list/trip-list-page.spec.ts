import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { InMemoryTripRepository } from '../../../core/data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../../../core/data/trip.repository';
import type { Trip, TripStatus } from '../../../core/models/trip.model';
import { STORAGE_PREFIX } from '../../../core/utils/stored-choice';
import { TripActions } from '../trip-actions';
import { TRIP_LIST_STATUS_KEY, TripListPage } from './trip-list-page';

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

describe('TripListPage', () => {
  let fixture: ComponentFixture<TripListPage>;

  beforeEach(() => localStorage.clear());

  async function render(trips: Trip[] = TRIPS): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [TripListPage],
      providers: [
        provideRouter([]),
        TripActions,
        { provide: TRIP_REPOSITORY, useValue: new InMemoryTripRepository(trips) },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    fixture = TestBed.createComponent(TripListPage);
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
    expect(selectedChips().map(text)).toEqual(['Attivi']);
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
    expect(selectedChips().map(text)).toEqual(['Attivi']);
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
    expect(text(el().querySelector('.filters mat-label'))).toBe('Cerca viaggio');
    expect(el().querySelector('mat-chip-listbox')!.getAttribute('aria-label')).toBe(
      'Filtra per stato',
    );
    expect([...el().querySelectorAll('mat-chip-option')].map(text)).toEqual([
      'Attivi',
      'Da organizzare',
      'Organizzato',
      'Archiviati',
      'Tutti',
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
    expect(text(el().querySelector('.no-results p'))).toBe('Nessun viaggio corrisponde ai filtri.');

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
    expect(text(el().querySelector('.message'))).toBe(
      'Nessun viaggio ancora. Inizia con “Nuovo viaggio”.',
    );
  });
});
