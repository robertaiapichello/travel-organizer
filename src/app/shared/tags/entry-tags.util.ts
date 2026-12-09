import type { BaggageOption, FlightLeg, TripEntry } from '../../core/models/trip.model';
import {
  BAGGAGE_LABELS,
  CONNECTION_LABELS,
  connectionTagLabel,
  legConnectionTagLabel,
} from '../labels.constants';
import type { TagVariant, TagView } from './tag.model';

export type ConnectionKind = keyof typeof CONNECTION_LABELS;

/** Every kind of info tag shown on a destination card. */
export type EntryTagCategory = ConnectionKind | `baggage-${BaggageOption}`;

interface EntryTagStyle {
  readonly variant: TagVariant;
  readonly icons: readonly string[];
  readonly dot?: boolean;
}

/**
 * The single source of truth for the look of destination tags: every category has a
 * FIXED variant and icons, so the same tag always looks the same.
 */
export const ENTRY_TAG_STYLES: Readonly<Record<EntryTagCategory, EntryTagStyle>> = {
  direct: { variant: 'fill', icons: ['flight'] },
  'with-stops': { variant: 'outline', icons: [], dot: true },
  'baggage-none': { variant: 'dashed-muted', icons: ['no_luggage'] },
  'baggage-carry-on': { variant: 'outline', icons: ['backpack'] },
  'baggage-checked': { variant: 'outline', icons: ['luggage'] },
  'baggage-both': { variant: 'outline', icons: ['backpack', 'luggage'] },
};

export interface EntryTag extends TagView {
  readonly category: EntryTagCategory;
}

function tag(key: string, category: EntryTagCategory, label: string): EntryTag {
  const { variant, icons, dot } = ENTRY_TAG_STYLES[category];
  return { key, category, label, variant, icons, ...(dot ? { dot } : {}) };
}

const connectionOf = (leg: FlightLeg): ConnectionKind => (leg.direct ? 'direct' : 'with-stops');

/**
 * Info tags of a destination card, baggage last. A one-way destination has one
 * connection tag ("Diretto" / "1 scalo" / "Con scali" when the stopovers are not
 * listed); a round trip has one per leg ("Andata diretta", "Ritorno · 2 scali"...).
 */
export function entryTags(entry: Pick<TripEntry, 'outbound' | 'inbound' | 'baggage'>): EntryTag[] {
  const legs: EntryTag[] = [];
  if (entry.inbound) {
    for (const [key, leg] of [
      ['outbound', entry.outbound],
      ['inbound', entry.inbound],
    ] as const) {
      legs.push(
        tag(key, connectionOf(leg), legConnectionTagLabel(key, leg.direct, leg.stopovers.length)),
      );
    }
  } else {
    const leg = entry.outbound;
    legs.push(
      tag('connection', connectionOf(leg), connectionTagLabel(leg.direct, leg.stopovers.length)),
    );
  }
  return [...legs, tag('baggage', `baggage-${entry.baggage}`, BAGGAGE_LABELS[entry.baggage])];
}
