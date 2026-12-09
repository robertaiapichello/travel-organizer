import { TRIP_STATUSES } from '../../core/models/trip.model';
import { TRIP_STATUS_LABELS } from '../labels.constants';
import { statusTag } from './status-tag.util';

describe('statusTag', () => {
  it('to organize = dashed, organized = lavender fill, archived = neutral', () => {
    expect(TRIP_STATUSES.map((s) => statusTag(s).variant)).toEqual(['dashed', 'fill', 'neutral']);
  });

  it('always carries the status as text', () => {
    for (const status of TRIP_STATUSES) {
      expect(statusTag(status)).toMatchObject({
        label: TRIP_STATUS_LABELS[status],
        category: `status-${status}`,
      });
    }
  });
});
