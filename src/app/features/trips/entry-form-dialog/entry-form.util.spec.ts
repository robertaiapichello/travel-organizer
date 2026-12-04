import { TestBed } from '@angular/core/testing';
import { FormControl, NonNullableFormBuilder } from '@angular/forms';
import { TEST_AIRPORTS } from '../../../core/airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../../../core/models/test-entries.fixture';
import type { TripEntry } from '../../../core/models/trip.model';
import {
  createEntryForm,
  createStopoverForm,
  legHasData,
  legInfo,
  timeValidator,
  toEntryDraft,
} from './entry-form.util';

const ENTRY: TripEntry = { ...testEntryDraft(), id: 'e1' };
const form = (entry?: TripEntry) => createEntryForm(TestBed.inject(NonNullableFormBuilder), entry);

describe('entry form', () => {
  it('timeValidator accepts empty values and HH:mm only', () => {
    expect(timeValidator(new FormControl(''))).toBeNull();
    expect(timeValidator(new FormControl('07:05'))).toBeNull();
    expect(timeValidator(new FormControl('7:05'))).toEqual({ time: true });
    expect(timeValidator(new FormControl('24:00'))).toEqual({ time: true });
  });

  it('round-trips a stored entry through the form', () => {
    expect(toEntryDraft(form(ENTRY).getRawValue())).toEqual({
      ...testEntryDraft(),
      notes: undefined,
      link: undefined,
    });
  });

  it('disables the inbound leg of a one-way entry and saves no inbound', () => {
    const oneWay = { ...ENTRY, returnDate: undefined, inbound: undefined };
    const f = form(oneWay);
    expect(f.controls.inbound.disabled).toBe(true);
    expect(f.valid).toBe(true);
    expect(toEntryDraft(f.getRawValue()).inbound).toBeUndefined();
  });

  it('drops stopovers of a direct leg when building the draft', () => {
    const f = form(ENTRY);
    f.controls.outbound.controls.stopovers.push(
      createStopoverForm(TestBed.inject(NonNullableFormBuilder), {
        airport: TEST_AIRPORTS.FCO,
        arrivalTime: '08:00',
        departureTime: '09:00',
      }),
    );
    expect(toEntryDraft(f.getRawValue()).outbound.stopovers).toEqual([]);
  });

  it('flags the cross-leg rule on the form root', () => {
    // Same date: the inbound 08:00 departs before the outbound arrives at 08:40.
    const f = form({ ...ENTRY, returnDate: '2026-05-10', inbound: testLeg('08:00', '09:40') });
    expect(f.hasError('inboundBeforeOutbound')).toBe(true);

    f.controls.inbound.patchValue({ departureTime: '20:00', arrivalTime: '21:40' });
    expect(f.hasError('inboundBeforeOutbound')).toBe(false);
    expect(f.valid).toBe(true);
  });

  it('reports layovers even before the whole leg is complete', () => {
    const f = form(ENTRY);
    const outbound = f.controls.outbound;
    outbound.patchValue({ direct: false, arrivalTime: '' });
    outbound.controls.stopovers.push(
      createStopoverForm(TestBed.inject(NonNullableFormBuilder), {
        airport: TEST_AIRPORTS.FCO,
        arrivalTime: '23:10',
        departureTime: '01:00',
      }),
    );

    expect(legInfo(f, 'outbound')).toEqual({ total: null, dayOffset: null, layovers: [110] });

    outbound.patchValue({ arrivalTime: '02:45' });
    // 07:00 -> FCO 23:10 / 01:00 -> PRG 02:45 (+1)
    expect(legInfo(f, 'outbound')).toEqual({ total: 1185, dayOffset: 1, layovers: [110] });
  });

  it('knows when a leg holds data worth confirming', () => {
    const f = form();
    expect(legHasData(f.controls.inbound)).toBe(false);
    f.controls.inbound.patchValue({ direct: false });
    expect(legHasData(f.controls.inbound)).toBe(true);
    expect(legHasData(form(ENTRY).controls.inbound)).toBe(true);
  });
});
