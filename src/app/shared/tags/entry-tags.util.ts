import type { BaggageOption, FlightLeg, TripEntry } from '../../core/models/trip.model';
import { BAGGAGE_LABELS, CONNECTION_LABELS, LEG_CONNECTION_LABELS } from '../labels.constants';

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
  /** Unique within a card (a round trip has two connection tags). */
  key: string;
  category: EntryTagCategory;
  label: string;
  icon: string;
  color: TagColor;
}

function tag(key: string, category: EntryTagCategory, label: string): EntryTag {
  return {
    key,
    category,
    label,
    icon: ENTRY_TAG_ICONS[category],
    color: ENTRY_TAG_COLORS[category],
  };
}

const connectionOf = (leg: FlightLeg): ConnectionKind => (leg.direct ? 'direct' : 'with-stops');

/**
 * Info tags of a destination card, baggage last. A one-way destination has one
 * connection tag ("Diretto" / "Con scali"); a round trip has one per leg ("Andata
 * diretta", "Ritorno con scali", ...). A leg's tag keeps the fixed colour of its
 * connection category, so "direct" always looks the same.
 */
export function entryTags(entry: Pick<TripEntry, 'outbound' | 'inbound' | 'baggage'>): EntryTag[] {
  const legs: EntryTag[] = [];
  if (entry.inbound) {
    for (const [key, leg] of [
      ['outbound', entry.outbound],
      ['inbound', entry.inbound],
    ] as const) {
      const connection = connectionOf(leg);
      legs.push(tag(key, connection, LEG_CONNECTION_LABELS[key][connection]));
    }
  } else {
    const connection = connectionOf(entry.outbound);
    legs.push(tag('connection', connection, CONNECTION_LABELS[connection]));
  }
  return [...legs, tag('baggage', `baggage-${entry.baggage}`, BAGGAGE_LABELS[entry.baggage])];
}
