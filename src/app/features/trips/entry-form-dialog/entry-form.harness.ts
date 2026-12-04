import { ENTRY_FORM_LABELS } from '../../../shared/labels.constants';
/**
 * Test helper that drives the destination dialog through its DOM, like a user.
 * Used by unit tests only (never imported by application code).
 */
export class EntryFormHarness {
  constructor(
    /** Lets Angular, the overlay and pending promises settle after each interaction. */
    readonly settle: () => Promise<void>,
    /** The dialog's element (in the overlay by default). */
    readonly dialog: () => HTMLElement = () =>
      document.querySelector<HTMLElement>('app-entry-form-dialog')!,
  ) {}

  section(leg: 'outbound' | 'inbound'): HTMLElement | null {
    return this.dialog().querySelector<HTMLElement>(`section[data-leg="${leg}"]`);
  }

  saveButton(): HTMLButtonElement {
    return this.dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  }

  errors(scope: ParentNode = this.dialog()): string[] {
    return [...scope.querySelectorAll('mat-error')].map((e) => e.textContent!.trim());
  }

  async type(selector: string, value: string, scope: ParentNode = this.dialog()): Promise<void> {
    const input = scope.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`${selector} not found`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));
    await this.settle();
  }

  async setTime(
    leg: 'outbound' | 'inbound',
    field: 'departureTime' | 'arrivalTime',
    value: string,
  ): Promise<void> {
    await this.type(`section[data-leg="${leg}"] > .row input[formcontrolname="${field}"]`, value);
  }

  /** Types `query` in the airport field labelled `label` and picks the option for `iata`. */
  async pickAirport(
    label: string,
    query: string,
    iata: string,
    scope: ParentNode = this.dialog(),
  ): Promise<void> {
    const field = [...scope.querySelectorAll('app-airport-field')].find(
      (f) => f.querySelector('mat-label')?.textContent?.trim() === label,
    );
    if (!field) {
      throw new Error(`Airport field "${label}" not found`);
    }
    const input = field.querySelector('input')!;
    input.focus();
    input.dispatchEvent(new Event('focus'));
    input.dispatchEvent(new Event('focusin'));
    await this.settle();
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await this.settle();
    const option = [...document.querySelectorAll<HTMLElement>('mat-option')].find((o) =>
      o.textContent?.trim().startsWith(`${iata} –`),
    );
    if (!option) {
      throw new Error(`No option for ${iata} after typing "${query}"`);
    }
    option.click();
    input.dispatchEvent(new Event('blur'));
    await this.settle();
  }

  async toggleDirect(leg: 'outbound' | 'inbound'): Promise<void> {
    this.section(leg)!.querySelector<HTMLButtonElement>('mat-slide-toggle button')!.click();
    await this.settle();
  }

  async clickButton(text: string, scope: ParentNode = this.dialog()): Promise<void> {
    const button = [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.trim().endsWith(text),
    );
    if (!button) {
      throw new Error(`Button "${text}" not found`);
    }
    button.click();
    await this.settle();
  }

  /** Fills a valid one-way BRI -> PRG destination on 10/05/2026, 07:00 -> 08:40, 300 €. */
  async fillValidOneWay(): Promise<void> {
    await this.pickAirport(ENTRY_FORM_LABELS.origin, 'bari', 'BRI');
    await this.pickAirport(ENTRY_FORM_LABELS.destination, 'prague', 'PRG');
    await this.type('input[formcontrolname="departureDate"]', '10/05/2026');
    await this.setTime('outbound', 'departureTime', '07:00');
    await this.setTime('outbound', 'arrivalTime', '08:40');
    await this.type('input[formcontrolname="totalPrice"]', '300');
  }
}
