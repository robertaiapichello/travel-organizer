import { TEST_AIRPORTS } from '../../core/airports/test-airports.fixture';
import { testLeg } from '../../core/models/test-entries.fixture';
import { BAGGAGE_OPTIONS, type FlightLeg, type Stopover } from '../../core/models/trip.model';
import { BAGGAGE_LABELS, CONNECTION_LABELS } from '../labels.constants';
import { ENTRY_TAG_STYLES, entryTags } from './entry-tags.util';

const direct = testLeg('07:00', '08:40');
/** With stopovers, none listed ("Con scali"). */
const withStops: FlightLeg = { ...direct, direct: false };
const stop: Stopover = { airport: TEST_AIRPORTS.ZRH, arrivalTime: '08:00', departureTime: '09:00' };
const twoStops: FlightLeg = { ...withStops, stopovers: [stop, stop] };
const oneStop: FlightLeg = { ...withStops, stopovers: [stop] };

describe('entryTags', () => {
  it('one-way: the connection tag, then the baggage tag', () => {
    expect(entryTags({ outbound: direct, baggage: 'checked' })).toEqual([
      {
        key: 'connection',
        category: 'direct',
        label: CONNECTION_LABELS.direct,
        variant: 'fill',
        icons: ['flight'],
      },
      {
        key: 'baggage',
        category: 'baggage-checked',
        label: BAGGAGE_LABELS.checked,
        variant: 'outline',
        icons: ['luggage'],
      },
    ]);
  });

  it('with stopovers: outline tag with the lime dot and the stopover count', () => {
    const [connection] = entryTags({ outbound: oneStop, baggage: 'none' });
    expect(connection).toMatchObject({
      label: '1 scalo',
      variant: 'outline',
      dot: true,
      category: 'with-stops',
    });
    expect(entryTags({ outbound: twoStops, baggage: 'none' })[0].label).toBe('2 scali');
    expect(entryTags({ outbound: withStops, baggage: 'none' })[0].label).toBe(
      CONNECTION_LABELS['with-stops'],
    );
  });

  it('round trip: one connection tag per leg', () => {
    const tags = entryTags({ outbound: direct, inbound: oneStop, baggage: 'none' });
    expect(tags.map((t) => [t.label, t.category, t.variant])).toEqual([
      ['Andata diretta', 'direct', 'fill'],
      ['Ritorno · 1 scalo', 'with-stops', 'outline'],
      [BAGGAGE_LABELS.none, 'baggage-none', 'dashed-muted'],
    ]);
    expect(
      entryTags({ outbound: withStops, inbound: direct, baggage: 'none' }).map((t) => t.label),
    ).toEqual(['Andata con scali', 'Ritorno diretto', BAGGAGE_LABELS.none]);
    expect(new Set(tags.map((t) => t.key)).size).toBe(tags.length);
  });

  it('baggage: an icon per bag, none is dashed and muted', () => {
    expect(BAGGAGE_OPTIONS.map((b) => entryTags({ outbound: direct, baggage: b })[1])).toEqual(
      BAGGAGE_OPTIONS.map((b) =>
        expect.objectContaining({
          label: BAGGAGE_LABELS[b],
          ...ENTRY_TAG_STYLES[`baggage-${b}`],
        }),
      ),
    );
    expect(ENTRY_TAG_STYLES['baggage-none'].variant).toBe('dashed-muted');
    expect(ENTRY_TAG_STYLES['baggage-both'].icons).toHaveLength(2);
  });

  it('every tag has a text label and at least an icon or a dot besides colour', () => {
    for (const style of Object.values(ENTRY_TAG_STYLES)) {
      expect(style.icons.length > 0 || style.dot).toBe(true);
    }
  });
});
