import { ROUTE_TEST_AIRPORTS, TEST_AIRPORTS } from '../../core/airports/test-airports.fixture';
import { testRouteEntry } from '../../core/models/test-entries.fixture';
import { JOURNEY_LABELS, routeGroupTitle } from '../labels.constants';
import { routeGroupTitleOf } from './route-group.util';

describe('routeGroupTitleOf', () => {
  const { BRI } = TEST_AIRPORTS;
  const { OTP } = ROUTE_TEST_AIRPORTS;

  it('names the cities, the journey type and the month of departure', () => {
    expect(routeGroupTitleOf(testRouteEntry('a', BRI, OTP, '2026-12-05', 100))).toBe(
      routeGroupTitle('Bari', 'Bucarest', JOURNEY_LABELS.oneWay, 'dicembre 2026'),
    );
    expect(routeGroupTitleOf(testRouteEntry('b', BRI, OTP, '2027-01-05', 100, true))).toBe(
      routeGroupTitle('Bari', 'Bucarest', JOURNEY_LABELS.roundTrip, 'gennaio 2027'),
    );
  });
});
