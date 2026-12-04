import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { AIRPORT_DATASET_LOADER } from '../../core/airports/airport-catalog.service';
import { TEST_AIRPORTS, testAirportDataset } from '../../core/airports/test-airports.fixture';
import { TouchedOrDirtyErrorStateMatcher } from '../forms/error-state.util';
import { airportSelectedValidator } from '../forms/form.validators';
import { ErrorStateMatcher } from '@angular/material/core';
import { AirportFieldComponent, type AirportControlValue } from './airport-field.component';
import { AIRPORT_FIELD_LABELS } from '../labels.constants';

@Component({
  imports: [AirportFieldComponent],
  providers: [{ provide: ErrorStateMatcher, useClass: TouchedOrDirtyErrorStateMatcher }],
  template: `<app-airport-field
    [control]="control"
    label="Partenza da"
    [extraError]="extra()"
    [errorStateMatcher]="groupMatcher"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {
  readonly control = new FormControl<AirportControlValue>(null, [
    Validators.required,
    airportSelectedValidator,
  ]);
  readonly extra = signal<string | null>(null);
  /** Like a cross-field matcher: in error when the control is invalid or `extra` is set. */
  readonly groupMatcher: ErrorStateMatcher = {
    isErrorState: (control) =>
      (!!control?.invalid && (control.touched || control.dirty)) || !!this.extra(),
  };
}

describe('AirportFieldComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let loader: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    loader = vi.fn(async () => testAirportDataset());
    TestBed.configureTestingModule({
      providers: [{ provide: AIRPORT_DATASET_LOADER, useValue: loader }],
    });
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  const input = () => (fixture.nativeElement as HTMLElement).querySelector('input')!;
  const errors = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('mat-error')].map((e) =>
      e.textContent?.trim(),
    );
  const options = () => [...document.querySelectorAll<HTMLElement>('mat-option')];

  async function typeQuery(text: string): Promise<void> {
    input().focus();
    input().dispatchEvent(new Event('focusin'));
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('loads the dataset only when the field is first focused', async () => {
    expect(loader).not.toHaveBeenCalled();

    input().dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    input().dispatchEvent(new Event('focus'));
    await fixture.whenStable();

    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('shows "BRI – Bari, Italia" options with the airport name as secondary text', async () => {
    input().dispatchEvent(new Event('focus'));
    await typeQuery('bari');

    expect(options()).toHaveLength(1);
    expect(options()[0].querySelector('.option-label')?.textContent?.trim()).toBe(
      'BRI – Bari, Italia',
    );
    expect(options()[0].querySelector('.option-name')?.textContent?.trim()).toBe(
      'Bari / Palese International Airport',
    );
  });

  it('is valid only once an option is picked', async () => {
    input().dispatchEvent(new Event('focus'));
    await typeQuery('Bari');

    expect(fixture.componentInstance.control.hasError('airport')).toBe(true);
    expect(errors()).toEqual([AIRPORT_FIELD_LABELS.notSelected]);

    options()[0].click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.control.value).toEqual(TEST_AIRPORTS.BRI);
    expect(fixture.componentInstance.control.valid).toBe(true);
    expect(input().value).toBe('BRI – Bari, Italia');
    expect(errors()).toEqual([]);
  });

  it('shows the required error, then an extra (group) error', async () => {
    const control = fixture.componentInstance.control;
    control.markAsTouched();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(errors()).toEqual([AIRPORT_FIELD_LABELS.required]);

    control.setValue(TEST_AIRPORTS.BRI);
    fixture.componentInstance.extra.set('Stesso aeroporto');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(errors()).toEqual(['Stesso aeroporto']);

    fixture.componentInstance.extra.set(null);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(errors()).toEqual([]);
  });

  it('marks the field as required', () => {
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.mat-mdc-form-field-required-marker'),
    ).not.toBeNull();
  });
});
