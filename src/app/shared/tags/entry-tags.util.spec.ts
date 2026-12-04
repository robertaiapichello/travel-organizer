import { testLeg } from '../../core/models/test-entries.fixture';
import { BAGGAGE_OPTIONS, type FlightLeg } from '../../core/models/trip.model';
import { ENTRY_TAG_COLORS, entryTags } from './entry-tags.util';
import { BAGGAGE_LABELS, CONNECTION_LABELS } from '../labels.constants';

const direct = testLeg('07:00', '08:40');
const withStops: FlightLeg = { ...direct, direct: false };

describe('entryTags', () => {
  it('one-way: the connection tag, then the baggage tag', () => {
    expect(entryTags({ outbound: direct, baggage: 'checked' })).toEqual([
      {
        key: 'connection',
        category: 'direct',
        label: CONNECTION_LABELS.direct,
        icon: 'flight',
        color: 'primary',
      },
      {
        key: 'baggage',
        category: 'baggage-checked',
        label: BAGGAGE_LABELS.checked,
        icon: 'luggage',
        color: 'violet',
      },
    ]);
    expect(entryTags({ outbound: withStops, baggage: 'none' }).map((t) => t.label)).toEqual([
      CONNECTION_LABELS['with-stops'],
      BAGGAGE_LABELS.none,
    ]);
  });

  it('round trip: one connection tag per leg', () => {
    const tags = entryTags({ outbound: direct, inbound: withStops, baggage: 'none' });
    expect(tags.map((t) => [t.label, t.category, t.color])).toEqual([
      ['Andata diretta', 'direct', 'primary'],
      ['Ritorno con scali', 'with-stops', 'orange'],
      [BAGGAGE_LABELS.none, 'baggage-none', 'neutral'],
    ]);
    expect(
      entryTags({ outbound: withStops, inbound: direct, baggage: 'none' }).map((t) => t.label),
    ).toEqual(['Andata con scali', 'Ritorno diretto', BAGGAGE_LABELS.none]);
    expect(new Set(tags.map((t) => t.key)).size).toBe(tags.length);
  });

  it('always gives the same category the same colour', () => {
    for (const baggage of BAGGAGE_OPTIONS) {
      const [connection, baggageTag] = entryTags({ outbound: direct, baggage });
      expect(connection.color).toBe(ENTRY_TAG_COLORS.direct);
      expect(baggageTag.color).toBe(ENTRY_TAG_COLORS[`baggage-${baggage}`]);
    }
  });

  it('uses a distinct colour for every category', () => {
    const colors = Object.values(ENTRY_TAG_COLORS);
    expect(new Set(colors).size).toBe(colors.length);
  });
});
