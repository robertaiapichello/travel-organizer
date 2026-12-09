import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { TEST_AIRPORTS } from '../../../core/airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../../../core/models/test-entries.fixture';
import type { TripEntry } from '../../../core/models/trip.model';
import { EntryCardComponent } from './entry-card.component';
import { FLIGHT_LABELS, JOURNEY_LABELS } from '../../../shared/labels.constants';

registerLocaleData(localeIt);

const ENTRY: TripEntry = { ...testEntryDraft(), id: 'e1' };
const ONE_WAY: TripEntry = { ...ENTRY, returnDate: undefined, inbound: undefined };

describe('EntryCardComponent', () => {
  let fixture: ComponentFixture<EntryCardComponent>;

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [EntryCardComponent],
      providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
      ],
    }),
  );

  function render(entry: TripEntry): HTMLElement {
    fixture = TestBed.createComponent(EntryCardComponent);
    fixture.componentRef.setInput('entry', entry);
    fixture.componentRef.setInput('adults', 2);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
  const tagsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('ul.tags app-tag')];
  /** Icon names, then the label: "backpack luggage Bagaglio a mano e da stiva". */
  const tagText = (tag: HTMLElement) =>
    [...tag.querySelectorAll('mat-icon, .label')].map(text).join(' ');

  describe('tags', () => {
    it('one-way: "Diretto" / "Con scali" and the baggage, with fixed variants', () => {
      const el = render(ONE_WAY);
      expect(tagsOf(el).map(tagText)).toEqual(['flight Diretto', 'backpack Bagaglio a mano']);
      expect(tagsOf(el).map((t) => t.dataset['variant'])).toEqual(['fill', 'outline']);
      expect(el.querySelector('ul.tags')?.getAttribute('aria-label')).toBe('Caratteristiche');

      const withStops = render({ ...ONE_WAY, outbound: { ...ONE_WAY.outbound, direct: false } });
      expect(tagText(tagsOf(withStops)[0])).toBe('Con scali');
      expect(tagsOf(withStops)[0].dataset['variant']).toBe('outline');
      expect(tagsOf(withStops)[0].querySelector('.dot')).not.toBeNull();
    });

    it('round trip: one tag per leg, same look for the same connection', () => {
      const el = render({
        ...ENTRY,
        inbound: { ...ENTRY.inbound!, direct: false },
        baggage: 'both',
      });
      const tags = tagsOf(el);

      expect(tags.map(tagText)).toEqual([
        'flight Andata diretta',
        'Ritorno con scali',
        'backpack luggage Bagaglio a mano e da stiva',
      ]);
      expect(tags.map((t) => t.getAttribute('data-tag'))).toEqual([
        'direct',
        'with-stops',
        'baggage-both',
      ]);
      expect(tags.map((t) => t.dataset['variant'])).toEqual(['fill', 'outline', 'outline']);
    });
  });

  describe('legs', () => {
    const codes = (legEl: HTMLElement) =>
      [...legEl.querySelectorAll('.airports app-route-line .code')].map(text);
    const leg = (el: HTMLElement, key: string) =>
      el.querySelector<HTMLElement>(`section.leg[data-leg="${key}"]`);

    it('one-way: times, airports and total duration, no leg title', () => {
      const el = render(ONE_WAY);
      const outbound = leg(el, 'outbound')!;

      expect(text(outbound.querySelector('.times'))).toBe('07:00 → 08:40');
      expect(codes(outbound)).toEqual(['BRI', 'PRG']);
      expect(text(outbound.querySelector('.duration'))).toBe('schedule 1h 40min');
      expect(outbound.querySelector('.leg-title')).toBeNull();
      expect(outbound.getAttribute('aria-label')).toBe(
        'Andata: BRI 07:00, PRG 08:40, durata totale 1h 40min',
      );
      expect(leg(el, 'inbound')).toBeNull();
      expect([...el.querySelectorAll('.route > span')].map(text)).toEqual(['Bari', 'Praga']);
    });

    it('round trip: the inbound flies the same airports reversed', () => {
      const el = render(ENTRY);

      expect(text(leg(el, 'outbound')!.querySelector('.leg-title'))).toBe(FLIGHT_LABELS.outbound);
      expect(text(leg(el, 'inbound')!.querySelector('.leg-title'))).toBe(FLIGHT_LABELS.inbound);
      expect(codes(leg(el, 'inbound')!)).toEqual(['PRG', 'BRI']);
      expect(text(leg(el, 'inbound')!.querySelector('.times'))).toBe('09:30 → 11:10');
    });

    it('uses h4 leg headings under a group heading', () => {
      fixture = TestBed.createComponent(EntryCardComponent);
      fixture.componentRef.setInput('entry', ENTRY);
      fixture.componentRef.setInput('adults', 2);
      fixture.componentRef.setInput('headingLevel', 4);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      expect([...el.querySelectorAll('.leg-title')].map((h) => h.tagName)).toEqual(['H4', 'H4']);
    });

    it('shows "+1" for an arrival on the next day', () => {
      const el = render({ ...ONE_WAY, outbound: testLeg('23:30', '01:10') });
      expect(text(leg(el, 'outbound')!.querySelector('.times'))).toBe('23:30 → 01:10 +1');
      expect(leg(el, 'outbound')!.getAttribute('aria-label')).toContain('01:10 (+1)');
    });

    it('lists stopovers in an expansion panel, with layover and total incl. layovers', async () => {
      const el = render({
        ...ONE_WAY,
        outbound: {
          direct: false,
          departureTime: '07:00',
          arrivalTime: '12:30',
          stopovers: [{ airport: TEST_AIRPORTS.FCO, arrivalTime: '08:05', departureTime: '10:00' }],
        },
      });
      const outbound = leg(el, 'outbound')!;
      const panel = outbound.querySelector('mat-expansion-panel')!;

      expect(text(outbound.querySelector('.duration'))).toBe('schedule 5h 30min');
      expect(text(panel.querySelector('mat-panel-title'))).toBe('1 scalo');
      expect(text(panel.querySelector('li'))).toBe(
        'FCO – Roma, Italia Arrivo allo scalo 08:05 · Ripartenza 10:00 Sosta 1h 55min',
      );
    });

    it('has no expansion panel for a leg without stopovers', () => {
      const el = render({ ...ONE_WAY, outbound: { ...ONE_WAY.outbound, direct: false } });
      expect(el.querySelector('mat-expansion-panel')).toBeNull();
    });
  });

  it('labels the card buttons with the destination', () => {
    const el = render(ENTRY);
    const labels = [...el.querySelectorAll('mat-card-actions button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(labels).toEqual(['Modifica destinazione BRI → PRG', 'Elimina destinazione BRI → PRG']);
  });

  describe('route arrow', () => {
    const arrow = (el: HTMLElement) => el.querySelector<HTMLElement>('.route mat-icon')!;

    it('is a double arrow labelled "Andata e ritorno" when there is a return date', () => {
      const icon = arrow(render(ENTRY));

      expect(icon.textContent?.trim()).toBe('swap_horiz');
      expect(icon.getAttribute('role')).toBe('img');
      expect(icon.getAttribute('aria-hidden')).toBe('false');
      expect(icon.getAttribute('aria-label')).toBe(JOURNEY_LABELS.roundTrip);
    });

    it('is a single arrow labelled "Solo andata" for a one-way destination', () => {
      const icon = arrow(render(ONE_WAY));

      expect(icon.textContent?.trim()).toBe('east');
      expect(icon.getAttribute('aria-label')).toBe(JOURNEY_LABELS.oneWay);
    });

    it('shows the label as a tooltip', async () => {
      const icon = arrow(render(ONE_WAY));

      icon.dispatchEvent(new MouseEvent('mouseenter'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.querySelector('.mat-mdc-tooltip')?.textContent).toContain(
        JOURNEY_LABELS.oneWay,
      );
    });
  });
});
