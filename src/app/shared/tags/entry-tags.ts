import type { BaggageOption, TripEntry } from '../../core/models/trip.model';
import { BAGGAGE_LABELS, CONNECTION_LABELS } from '../labels';

export type ConnectionKind = keyof typeof CONNECTION_LABELS;

/** Every kind of info tag shown on a destination card. */
export type EntryTagCategory = ConnectionKind | `baggage-${BaggageOption}`;

/**
 * Colours available to tags. Each one is defined once, as CSS custom properties,
 * in `_tag-colors.scss` (`$tag-colors`): keep the two lists in sync.
 */
export type TagColor = 'primary' | 'neutral' | 'orange' | 'cyan' | 'violet' | 'rose';

/**
 * The single source of truth for tag colours: every category has a FIXED colour,
 * so the same tag always looks the same.
 */
export const ENTRY_TAG_COLORS: Readonly<Record<EntryTagCategory, TagColor>> = {
  direct: 'primary',
  'with-stops': 'orange',
  'baggage-none': 'neutral',
  'baggage-carry-on': 'cyan',
  'baggage-checked': 'violet',
  'baggage-both': 'rose',
};

const ENTRY_TAG_ICONS: Readonly<Record<EntryTagCategory, string>> = {
  direct: 'flight',
  'with-stops': 'connecting_airports',
  'baggage-none': 'no_luggage',
  'baggage-carry-on': 'luggage',
  'baggage-checked': 'luggage',
  'baggage-both': 'luggage',
};

export interface EntryTag {
  category: EntryTagCategory;
  label: string;
  icon: string;
  color: TagColor;
}

function tag(category: EntryTagCategory, label: string): EntryTag {
  return { category, label, icon: ENTRY_TAG_ICONS[category], color: ENTRY_TAG_COLORS[category] };
}

/** Info tags of a destination card: connection first, then baggage. */
export function entryTags(entry: Pick<TripEntry, 'baggage'> & { direct: boolean }): EntryTag[] {
  const connection: ConnectionKind = entry.direct ? 'direct' : 'with-stops';
  return [
    tag(connection, CONNECTION_LABELS[connection]),
    tag(`baggage-${entry.baggage}`, BAGGAGE_LABELS[entry.baggage]),
  ];
}
