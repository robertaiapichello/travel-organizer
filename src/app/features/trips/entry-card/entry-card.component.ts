import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { airportCity, airportLabel } from '../../../core/airports/airport-format.util';
import {
  arrivalDayOffset,
  formatDuration,
  legRoutes,
  type LegRoute,
  legTotalDuration,
  pricePerAdult,
  type ResolvedLeg,
  resolveLeg,
  stopoverDuration,
} from '../../../core/models/trip-rules.util';
import type { FlightLeg, TripEntry } from '../../../core/models/trip.model';
import {
  COMMON_LABELS,
  dayOffsetLabel,
  deleteDestinationLabel,
  DESTINATION_TAGS_LABEL,
  editDestinationLabel,
  ENTRY_CARD_LABELS,
  FLIGHT_LABELS,
  JOURNEY_LABELS,
  PRICE_MODE_LABELS,
  stopoversLabel,
} from '../../../shared/labels.constants';
import { RouteLineComponent } from '../../../shared/route-line/route-line.component';
import { entryTags } from '../../../shared/tags/entry-tags.util';
import { TagComponent } from '../../../shared/tags/tag.component';

export type PriceMode = 'total' | 'per-adult';

/** Presentational card for a single trip entry, shown in the UI as a "destinazione". */
@Component({
  selector: 'app-entry-card',
  imports: [
    CurrencyPipe,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatExpansionModule,
    MatIconModule,
    MatTooltipModule,
    RouteLineComponent,
    TagComponent,
  ],
  templateUrl: './entry-card.component.html',
  styleUrl: './entry-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryCardComponent {
  readonly entry = input.required<TripEntry>();
  readonly adults = input.required<number>();
  readonly priceMode = input<PriceMode>('total');
  /** Level of the leg headings: 4 when the cards sit under a group heading (h3). */
  readonly headingLevel = input<3 | 4>(3);

  readonly edit = output();
  readonly remove = output();

  protected readonly tagsLabel = DESTINATION_TAGS_LABEL;
  protected readonly flightLabels = FLIGHT_LABELS;
  protected readonly cardLabels = ENTRY_CARD_LABELS;
  protected readonly priceLabels = PRICE_MODE_LABELS;
  protected readonly common = COMMON_LABELS;
  protected readonly city = airportCity;
  protected readonly editLabel = editDestinationLabel;
  protected readonly deleteLabel = deleteDestinationLabel;

  /** Route arrow: double for a round trip (return date set), single for one-way. */
  protected readonly journey = computed(() =>
    this.entry().returnDate
      ? { icon: 'swap_horiz', label: JOURNEY_LABELS.roundTrip }
      : { icon: 'east', label: JOURNEY_LABELS.oneWay },
  );

  /** Display data of each leg: outbound, then inbound for a round trip. */
  protected readonly legs = computed(() => {
    const entry = this.entry();
    const routes = legRoutes(entry);
    const legs = [legView('outbound', entry.outbound, routes.outbound)];
    if (entry.inbound && routes.inbound) {
      legs.push(legView('inbound', entry.inbound, routes.inbound));
    }
    return legs;
  });

  /** Info tags (connection, baggage), each with its fixed look. */
  protected readonly tags = computed(() => entryTags(this.entry()));

  protected readonly displayedPrice = computed(() =>
    this.priceMode() === 'per-adult'
      ? pricePerAdult(this.entry().totalPrice, this.adults())
      : this.entry().totalPrice,
  );
}

function tryResolve(leg: FlightLeg, route: LegRoute): ResolvedLeg | null {
  try {
    return resolveLeg(leg, route);
  } catch {
    // Stored entries are validated by the store; never break the card on bad data.
    return null;
  }
}

/** What the card shows for one leg. */
function legView(key: 'outbound' | 'inbound', leg: FlightLeg, route: LegRoute) {
  const resolved = tryResolve(leg, route);
  const title = FLIGHT_LABELS[key];
  const duration = resolved ? formatDuration(legTotalDuration(resolved)) : '';
  const dayOffset = dayOffsetLabel(resolved ? arrivalDayOffset(resolved) : null);
  return {
    key,
    title,
    from: route.from.iata,
    to: route.to.iata,
    departureTime: leg.departureTime,
    arrivalTime: leg.arrivalTime,
    dayOffset,
    duration,
    stopoversTitle: stopoversLabel(leg.stopovers.length),
    stopovers: leg.stopovers.map((stop, i) => ({
      airport: airportLabel(stop.airport),
      arrivalTime: stop.arrivalTime,
      departureTime: stop.departureTime,
      layover: resolved ? formatDuration(stopoverDuration(resolved.stopovers[i])) : '',
    })),
    /** Read by screen readers instead of the visual layout (arrows, icons). */
    summary:
      `${title}: ${route.from.iata} ${leg.departureTime}, ${route.to.iata} ${leg.arrivalTime}` +
      (dayOffset ? ` (${dayOffset})` : '') +
      (duration ? `, ${FLIGHT_LABELS.totalDuration.toLowerCase()} ${duration}` : ''),
  };
}
