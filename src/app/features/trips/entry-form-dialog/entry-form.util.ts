import {
  type AbstractControl,
  type FormArray,
  type FormControl,
  type FormGroup,
  type NonNullableFormBuilder,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import type { Airport } from '../../../core/models/airport.model';
import {
  arrivalDayOffset,
  isInboundAfterOutbound,
  legRoutes,
  legTotalDuration,
  type LegRoute,
  MAX_LEG_DURATION_MINUTES,
  type ResolvedLeg,
  resolveLeg,
  roundToCents,
  stopoverDuration,
} from '../../../core/models/trip-rules.util';
import type {
  BaggageOption,
  FlightLeg,
  Stopover,
  TripEntry,
  TripEntryDraft,
} from '../../../core/models/trip.model';
import { fromIsoDate, toIsoDate } from '../../../core/utils/iso-date.util';
import { instantOf, isValidTime, nextOccurrence } from '../../../core/utils/zoned-time.util';
import type { AirportControlValue } from '../../../shared/airport-field/airport-field.component';
import {
  airportSelectedValidator,
  dateRangeValidator,
  differentAirportsValidator,
  httpUrlValidator,
} from '../../../shared/forms/form.validators';

export type LegKey = 'outbound' | 'inbound';

export type StopoverForm = FormGroup<{
  airport: FormControl<AirportControlValue>;
  arrivalTime: FormControl<string>;
  departureTime: FormControl<string>;
}>;

export type LegForm = FormGroup<{
  direct: FormControl<boolean>;
  departureTime: FormControl<string>;
  arrivalTime: FormControl<string>;
  stopovers: FormArray<StopoverForm>;
}>;

export type EntryForm = ReturnType<typeof createEntryForm>;
export type EntryFormValue = ReturnType<EntryForm['getRawValue']>;

/** Fails with `{ time: true }` when a non-empty value is not a valid HH:mm time. */
export function timeValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return !value || (typeof value === 'string' && isValidTime(value)) ? null : { time: true };
}

const TIME = [Validators.required, timeValidator];
const AIRPORT = [Validators.required, airportSelectedValidator];

export function createStopoverForm(fb: NonNullableFormBuilder, stopover?: Stopover): StopoverForm {
  return fb.group({
    airport: fb.control<AirportControlValue>(stopover?.airport ?? null, AIRPORT),
    arrivalTime: fb.control(stopover?.arrivalTime ?? '', TIME),
    departureTime: fb.control(stopover?.departureTime ?? '', TIME),
  });
}

export function createLegForm(fb: NonNullableFormBuilder, leg?: FlightLeg): LegForm {
  return fb.group({
    direct: fb.control(leg?.direct ?? true),
    departureTime: fb.control(leg?.departureTime ?? '', TIME),
    arrivalTime: fb.control(leg?.arrivalTime ?? '', TIME),
    stopovers: fb.array((leg?.stopovers ?? []).map((s) => createStopoverForm(fb, s))),
  });
}

/** True when any stopover row of the leg has an airport (picked or typed) or a time. */
export function stopoversHaveData(leg: LegForm): boolean {
  return leg.controls.stopovers
    .getRawValue()
    .some((s) => !!s.airport || !!s.arrivalTime || !!s.departureTime);
}

/** True when the leg form holds anything worth confirming before it is discarded. */
export function legHasData(leg: LegForm): boolean {
  const { direct, departureTime, arrivalTime, stopovers } = leg.getRawValue();
  return !direct || !!departureTime || !!arrivalTime || stopovers.length > 0;
}

/**
 * The destination form. The inbound leg group always exists but is DISABLED (so it is
 * neither validated nor saved) while there is no return date.
 */
export function createEntryForm(fb: NonNullableFormBuilder, entry: TripEntry | undefined) {
  const form = fb.group(
    {
      origin: fb.control<AirportControlValue>(entry?.origin ?? null, AIRPORT),
      destination: fb.control<AirportControlValue>(entry?.destination ?? null, AIRPORT),
      departureDate: fb.control<Date | null>(fromIsoDate(entry?.departureDate), [
        Validators.required,
      ]),
      returnDate: fb.control<Date | null>(fromIsoDate(entry?.returnDate)),
      outbound: createLegForm(fb, entry?.outbound),
      inbound: createLegForm(fb, entry?.inbound),
      totalPrice: fb.control<number | null>(entry?.totalPrice ?? null, [
        Validators.required,
        Validators.min(0),
      ]),
      baggage: fb.control<BaggageOption>(entry?.baggage ?? 'carry-on'),
      notes: fb.control(entry?.notes ?? ''),
      link: fb.control(entry?.link ?? '', [httpUrlValidator]),
    },
    {
      validators: [
        dateRangeValidator('departureDate', 'returnDate'),
        differentAirportsValidator('origin', 'destination'),
        flightLegsValidator,
      ],
    },
  );
  if (!entry?.returnDate) {
    form.controls.inbound.disable({ emitEvent: false });
  }
  return form;
}

function isAirport(value: AirportControlValue): value is Airport {
  return typeof value === 'object' && value !== null;
}

function isValidDate(value: Date | null): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/** Leg routes from the form, for the parts that are already valid. */
function routesOf(value: EntryFormValue): Partial<Record<LegKey, LegRoute>> {
  const { origin, destination, departureDate, returnDate } = value;
  if (!isAirport(origin) || !isAirport(destination) || !isValidDate(departureDate)) {
    return {};
  }
  return legRoutes({
    origin,
    destination,
    departureDate: toIsoDate(departureDate),
    returnDate: isValidDate(returnDate) ? toIsoDate(returnDate) : undefined,
  });
}

function toStopover(value: EntryFormValue['outbound']['stopovers'][number]): Stopover {
  return {
    airport: value.airport as Airport,
    arrivalTime: value.arrivalTime,
    departureTime: value.departureTime,
  };
}

/** A FlightLeg from its form value (stopovers dropped when direct). */
export function toFlightLeg(value: EntryFormValue['outbound']): FlightLeg {
  return {
    direct: value.direct,
    departureTime: value.departureTime,
    arrivalTime: value.arrivalTime,
    stopovers: value.direct ? [] : value.stopovers.map(toStopover),
  };
}

function isCompleteLeg(value: EntryFormValue['outbound']): boolean {
  return (
    isValidTime(value.departureTime) &&
    isValidTime(value.arrivalTime) &&
    (value.direct ||
      value.stopovers.every(
        (s) => isAirport(s.airport) && isValidTime(s.arrivalTime) && isValidTime(s.departureTime),
      ))
  );
}

/** Resolves a leg of the form, or null while it (or its route) is incomplete. */
function resolveFormLeg(form: EntryForm, key: LegKey): ResolvedLeg | null {
  if (form.controls[key].disabled) {
    return null;
  }
  const value = form.getRawValue();
  const route = routesOf(value)[key];
  return route && isCompleteLeg(value[key]) ? resolveLeg(toFlightLeg(value[key]), route) : null;
}

/**
 * Group validator for the legs, run once everything they need is valid:
 * `{ outboundTooLong }` / `{ inboundTooLong }` when a leg lasts more than 48 h (almost
 * certainly a wrong time) and `{ inboundBeforeOutbound }` when the inbound leg does not
 * depart strictly after the outbound arrival.
 */
export function flightLegsValidator(control: AbstractControl): ValidationErrors | null {
  const form = control as EntryForm;
  const outbound = resolveFormLeg(form, 'outbound');
  const inbound = resolveFormLeg(form, 'inbound');
  const errors: ValidationErrors = {};
  if (outbound && legTotalDuration(outbound) > MAX_LEG_DURATION_MINUTES) {
    errors['outboundTooLong'] = true;
  }
  if (inbound && legTotalDuration(inbound) > MAX_LEG_DURATION_MINUTES) {
    errors['inboundTooLong'] = true;
  }
  if (outbound && inbound && !isInboundAfterOutbound(outbound, inbound)) {
    errors['inboundBeforeOutbound'] = true;
  }
  return Object.keys(errors).length ? errors : null;
}

/** What the form shows live for a leg (all durations in minutes, null when unknown). */
export interface LegInfo {
  total: number | null;
  dayOffset: number | null;
  layovers: (number | null)[];
}

/** Total, "+1" and layover durations of a leg, as far as they can be computed. */
export function legInfo(form: EntryForm, key: LegKey): LegInfo {
  const leg = form.controls[key].getRawValue();
  const resolved = resolveFormLeg(form, key);
  if (resolved) {
    return {
      total: legTotalDuration(resolved),
      dayOffset: arrivalDayOffset(resolved),
      layovers: resolved.stopovers.map(stopoverDuration),
    };
  }
  // Incomplete leg: each layover is still known from its own two times, taking the
  // arrival on the leg date (exact except across a DST change during the layover).
  const date = routesOf(form.getRawValue())[key]?.date;
  return {
    total: null,
    dayOffset: null,
    layovers: leg.stopovers.map((s) => {
      if (
        !date ||
        !isAirport(s.airport) ||
        !isValidTime(s.arrivalTime) ||
        !isValidTime(s.departureTime)
      ) {
        return null;
      }
      const arrival = instantOf(date, s.arrivalTime, s.airport.tz);
      return stopoverDuration({
        arrival,
        departure: nextOccurrence(arrival, s.departureTime, s.airport.tz),
      });
    }),
  };
}

/**
 * The TripEntryDraft of a VALID form. `totalPrice` is the entry total to save when the
 * price field holds something else (a price per adult, see PriceEntry); by default the
 * field's value is the total.
 */
export function toEntryDraft(
  value: EntryFormValue,
  totalPrice: number = value.totalPrice!,
): TripEntryDraft {
  const returnDate = value.returnDate ? toIsoDate(value.returnDate) : undefined;
  return {
    origin: value.origin as Airport,
    destination: value.destination as Airport,
    departureDate: toIsoDate(value.departureDate!),
    returnDate,
    outbound: toFlightLeg(value.outbound),
    inbound: returnDate ? toFlightLeg(value.inbound) : undefined,
    totalPrice: roundToCents(totalPrice),
    baggage: value.baggage,
    notes: value.notes.trim() || undefined,
    link: value.link.trim() || undefined,
  };
}
