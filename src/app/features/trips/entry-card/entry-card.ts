import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { isFullyDirect, pricePerAdult } from '../../../core/models/trip-rules';
import type { TripEntry } from '../../../core/models/trip.model';
import {
  deleteDestinationLabel,
  DESTINATION_TAGS_LABEL,
  editDestinationLabel,
  JOURNEY_LABELS,
} from '../../../shared/labels';
import { entryTags } from '../../../shared/tags/entry-tags';

export type PriceMode = 'total' | 'per-adult';

/** Presentational card for a single trip entry, shown in the UI as a "destinazione". */
@Component({
  selector: 'app-entry-card',
  imports: [
    CurrencyPipe,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatTooltipModule,
  ],
  templateUrl: './entry-card.html',
  styleUrl: './entry-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryCard {
  readonly entry = input.required<TripEntry>();
  readonly adults = input.required<number>();
  readonly priceMode = input<PriceMode>('total');

  readonly edit = output();
  readonly remove = output();

  protected readonly tagsLabel = DESTINATION_TAGS_LABEL;
  protected readonly editLabel = editDestinationLabel;
  protected readonly deleteLabel = deleteDestinationLabel;

  /** Route arrow: double for a round trip (return date set), single for one-way. */
  protected readonly journey = computed(() =>
    this.entry().returnDate
      ? { icon: 'swap_horiz', label: JOURNEY_LABELS.roundTrip }
      : { icon: 'east', label: JOURNEY_LABELS.oneWay },
  );

  /** Info tags (connection, baggage), each with its fixed colour. */
  protected readonly tags = computed(() =>
    entryTags({ direct: isFullyDirect(this.entry()), baggage: this.entry().baggage }),
  );

  protected readonly displayedPrice = computed(() =>
    this.priceMode() === 'per-adult'
      ? pricePerAdult(this.entry().totalPrice, this.adults())
      : this.entry().totalPrice,
  );
}
