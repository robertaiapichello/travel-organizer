import { Injectable, type Provider } from '@angular/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MAT_DATE_LOCALE,
  NativeDateAdapter,
  type MatDateFormats,
} from '@angular/material/core';
import { DATEPICKER_LABELS } from '../../shared/labels.constants';

const DAY_MONTH_YEAR = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*$/;

/**
 * NativeDateAdapter that also parses typed dates in Italian order (dd/MM/yyyy),
 * which Date.parse does not understand.
 */
@Injectable()
export class ItalianDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      if (!value.trim()) {
        return null;
      }
      const match = DAY_MONTH_YEAR.exec(value);
      if (!match) {
        return this.invalid();
      }
      const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
      const date = new Date(year, month - 1, day);
      return date.getDate() === day && date.getMonth() === month - 1 ? date : this.invalid();
    }
    return super.parse(value, parseFormat);
  }
}

/** Native formats with two-digit day and month, so inputs show dd/MM/yyyy. */
export const ITALIAN_DATE_FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { day: '2-digit', month: '2-digit', year: 'numeric' },
    monthLabel: { month: 'short' },
    monthYearLabel: { year: 'numeric', month: 'short' },
    dateA11yLabel: { year: 'numeric', month: 'long', day: 'numeric' },
    monthYearA11yLabel: { year: 'numeric', month: 'long' },
  },
};

@Injectable()
export class ItalianDatepickerIntl extends MatDatepickerIntl {
  override calendarLabel = DATEPICKER_LABELS.calendar;
  override openCalendarLabel = DATEPICKER_LABELS.openCalendar;
  override closeCalendarLabel = DATEPICKER_LABELS.closeCalendar;
  override prevMonthLabel = DATEPICKER_LABELS.prevMonth;
  override nextMonthLabel = DATEPICKER_LABELS.nextMonth;
  override prevYearLabel = DATEPICKER_LABELS.prevYear;
  override nextYearLabel = DATEPICKER_LABELS.nextYear;
  override prevMultiYearLabel = DATEPICKER_LABELS.prevMultiYear;
  override nextMultiYearLabel = DATEPICKER_LABELS.nextMultiYear;
  override switchToMonthViewLabel = DATEPICKER_LABELS.switchToMonthView;
  override switchToMultiYearViewLabel = DATEPICKER_LABELS.switchToMultiYearView;
}

export function provideItalianDates(): Provider[] {
  return [
    { provide: MAT_DATE_LOCALE, useValue: 'it-IT' },
    { provide: DateAdapter, useClass: ItalianDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: ITALIAN_DATE_FORMATS },
    { provide: MatDatepickerIntl, useClass: ItalianDatepickerIntl },
  ];
}
