import type { TripStatus } from '../../core/models/trip.model';
import { TRIP_STATUS_LABELS } from '../labels.constants';
import type { TagVariant, TagView } from './tag.model';

/** Fixed look of each trip status: dashed = still open, lavender = done, neutral = past. */
export const STATUS_TAG_VARIANTS: Readonly<Record<TripStatus, TagVariant>> = {
  'to-organize': 'dashed',
  organized: 'fill',
  archived: 'neutral',
};

/** The tag of a trip's status ("Da organizzare", "Organizzato", "Archiviato"). */
export function statusTag(status: TripStatus): TagView {
  return {
    key: 'status',
    label: TRIP_STATUS_LABELS[status],
    variant: STATUS_TAG_VARIANTS[status],
    icons: [],
    category: `status-${status}`,
  };
}

/** The tag of every status, built once (templates bind these, not new objects). */
export const STATUS_TAGS: Readonly<Record<TripStatus, TagView>> = {
  'to-organize': statusTag('to-organize'),
  organized: statusTag('organized'),
  archived: statusTag('archived'),
};
