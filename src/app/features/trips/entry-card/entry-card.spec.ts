import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import type { TripEntry } from '../../../core/models/trip.model';
import { EntryCard } from './entry-card';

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

describe('EntryCard', () => {
  let fixture: ComponentFixture<EntryCard>;

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  function render(entry: TripEntry): HTMLElement {
    TestBed.configureTestingModule({
      imports: [EntryCard],
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
      ],
    });
    fixture = TestBed.createComponent(EntryCard);
    fixture.componentRef.setInput('entry', entry);
    fixture.componentRef.setInput('adults', 2);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders connection and baggage as colour-coded tags', () => {
    const el = render(ENTRY);
    const tags = [...el.querySelectorAll('mat-chip.app-tag')];

    expect(tags.map((t) => t.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'flight Diretto',
      'luggage Bagaglio a mano',
    ]);
    expect(tags[0].classList).toContain('app-tag-primary');
    expect(tags[1].classList).toContain('app-tag-cyan');
    expect(el.querySelector('mat-chip-set')?.getAttribute('aria-label')).toBe('Caratteristiche');
  });

  it('uses the "Con scali" colour for flights with stops', () => {
    const el = render({ ...ENTRY, direct: false, baggage: 'both' });
    const tags = [...el.querySelectorAll('mat-chip.app-tag')];

    expect(tags[0].getAttribute('data-tag')).toBe('with-stops');
    expect(tags[0].classList).toContain('app-tag-orange');
    expect(tags[1].getAttribute('data-tag')).toBe('baggage-both');
    expect(tags[1].classList).toContain('app-tag-rose');
  });

  it('labels the card buttons with the destination', () => {
    const el = render(ENTRY);
    const labels = [...el.querySelectorAll('mat-card-actions button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(labels).toEqual([
      'Modifica destinazione Bari → Lisbona',
      'Elimina destinazione Bari → Lisbona',
    ]);
  });

  describe('route arrow', () => {
    const arrow = (el: HTMLElement) => el.querySelector<HTMLElement>('.route mat-icon')!;

    it('is a double arrow labelled "Andata e ritorno" when there is a return date', () => {
      const icon = arrow(render(ENTRY));

      expect(icon.textContent?.trim()).toBe('swap_horiz');
      expect(icon.getAttribute('role')).toBe('img');
      expect(icon.getAttribute('aria-hidden')).toBe('false');
      expect(icon.getAttribute('aria-label')).toBe('Andata e ritorno');
    });

    it('is a single arrow labelled "Solo andata" for a one-way destination', () => {
      const icon = arrow(render({ ...ENTRY, returnDate: undefined }));

      expect(icon.textContent?.trim()).toBe('east');
      expect(icon.getAttribute('aria-label')).toBe('Solo andata');
    });

    it('shows the label as a tooltip', async () => {
      const icon = arrow(render({ ...ENTRY, returnDate: undefined }));

      icon.dispatchEvent(new MouseEvent('mouseenter'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.querySelector('.mat-mdc-tooltip')?.textContent).toContain('Solo andata');
    });
  });
});
