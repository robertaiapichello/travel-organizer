import { BAGGAGE_OPTIONS } from '../../core/models/trip.model';
import { ENTRY_TAG_COLORS, entryTags } from './entry-tags';

describe('entryTags', () => {
  it('returns the connection tag, then the baggage tag', () => {
    expect(entryTags({ direct: true, baggage: 'checked' })).toEqual([
      { category: 'direct', label: 'Diretto', icon: 'flight', color: 'primary' },
      { category: 'baggage-checked', label: 'Bagaglio da stiva', icon: 'luggage', color: 'violet' },
    ]);
    expect(entryTags({ direct: false, baggage: 'none' })).toEqual([
      { category: 'with-stops', label: 'Con scali', icon: 'connecting_airports', color: 'orange' },
      { category: 'baggage-none', label: 'Nessun bagaglio', icon: 'no_luggage', color: 'neutral' },
    ]);
  });

  it('always gives the same category the same colour', () => {
    for (const baggage of BAGGAGE_OPTIONS) {
      const [connection, baggageTag] = entryTags({ direct: true, baggage });
      expect(connection.color).toBe(ENTRY_TAG_COLORS.direct);
      expect(baggageTag.color).toBe(ENTRY_TAG_COLORS[`baggage-${baggage}`]);
    }
  });

  it('uses a distinct colour for every category', () => {
    const colors = Object.values(ENTRY_TAG_COLORS);
    expect(new Set(colors).size).toBe(colors.length);
  });
});
