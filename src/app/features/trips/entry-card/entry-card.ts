import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { pricePerAdult } from '../../../core/models/trip-rules';
import type { TripEntry } from '../../../core/models/trip.model';
import {
  deleteDestinationLabel,
  DESTINATION_TAGS_LABEL,
  editDestinationLabel,
} from '../../../shared/labels';
import { entryTags } from '../../../shared/tags/entry-tags';

export type PriceMode = 'total' | 'per-adult';

/** Presentational card for a single trip entry, shown in the UI as a "destinazione". */
@Component({
  selector: 'app-entry-card',
  imports: [CurrencyPipe, DatePipe, MatCardModule, MatButtonModule, MatChipsModule, MatIconModule],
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

  /** Info tags (connection, baggage), each with its fixed colour. */
  protected readonly tags = computed(() => entryTags(this.entry()));

  protected readonly displayedPrice = computed(() =>
    this.priceMode() === 'per-adult'
      ? pricePerAdult(this.entry().totalPrice, this.adults())
      : this.entry().totalPrice,
  );
}
