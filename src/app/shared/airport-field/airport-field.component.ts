import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AirportCatalogService } from '../../core/airports/airport-catalog.service';
import { airportLabel } from '../../core/airports/airport-format.util';
import { searchAirports } from '../../core/airports/airport-search.util';
import type { Airport } from '../../core/models/airport.model';
import { AIRPORT_FIELD_LABELS } from '../labels.constants';

/** Value of an airport control: the picked Airport, or the text typed so far. */
export type AirportControlValue = Airport | string | null;

/**
 * Airport autocomplete bound to a FormControl<AirportControlValue>. Give the control
 * Validators.required (shows the asterisk) and airportSelectedValidator (typed text
 * that was not picked from the list is invalid).
 *
 * The dataset is loaded the first time the field gets focus.
 */
@Component({
  selector: 'app-airport-field',
  imports: [ReactiveFormsModule, MatAutocompleteModule, MatFormFieldModule, MatInputModule],
  templateUrl: './airport-field.component.html',
  styleUrl: './airport-field.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AirportFieldComponent {
  readonly control = input.required<FormControl<AirportControlValue>>();
  readonly label = input.required<string>();
  /** Message for an error that is not the control's own, e.g. a group "same airport" error. */
  readonly extraError = input<string | null>(null);
  /** Overrides the ErrorStateMatcher provided by the form (needed for group errors). */
  readonly errorStateMatcher = input<ErrorStateMatcher>();

  protected readonly catalog = inject(AirportCatalogService);
  protected readonly labels = AIRPORT_FIELD_LABELS;
  protected readonly displayWith = (value: AirportControlValue): string =>
    typeof value === 'string' ? value : value ? airportLabel(value) : '';

  /** Text typed so far ('' once an airport is picked). */
  protected readonly query = signal('');
  private readonly formMatcher = inject(ErrorStateMatcher);
  protected readonly matcher = computed(() => this.errorStateMatcher() ?? this.formMatcher);

  protected readonly options = computed(() => {
    const index = this.catalog.index();
    return index ? searchAirports(index, this.query()) : [];
  });

  /** A typed query that found nothing (only once the dataset is loaded). */
  protected readonly noResults = computed(
    () => !!this.catalog.index() && !!this.query().trim() && this.options().length === 0,
  );

  constructor() {
    const cdr = inject(ChangeDetectorRef);
    effect((onCleanup) => {
      const control = this.control();
      this.query.set(typeof control.value === 'string' ? control.value : '');
      // The control can also change from outside this view (markAllAsTouched, reset,
      // group validation): refresh the error state then too.
      const sub = control.events.subscribe(() => {
        this.query.set(typeof control.value === 'string' ? control.value : '');
        cdr.markForCheck();
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  protected loadAirports(): void {
    void this.catalog.load();
  }

  protected optionLabel(airport: Airport): string {
    return airportLabel(airport);
  }
}
