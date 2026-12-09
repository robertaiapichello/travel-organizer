/**
 * Look of a tag (TagComponent). Variants, not colours: each one is styled once, with
 * the theme tokens, in tag.component.scss.
 * - fill: lavender fill (direct flight, organized trip);
 * - outline: thin outline (stopovers, baggage);
 * - dashed: dashed outline (trip to organize);
 * - dashed-muted: dashed outline, muted text (no baggage);
 * - neutral: neutral fill, muted text (archived trip).
 */
export type TagVariant = 'fill' | 'outline' | 'dashed' | 'dashed-muted' | 'neutral';

/** What a tag shows. The text label is always there: colour never carries meaning alone. */
export interface TagView {
  /** Unique within a list of tags. */
  readonly key: string;
  readonly label: string;
  readonly variant: TagVariant;
  /** Material Symbols names, shown before the label (decorative: the label says it). */
  readonly icons: readonly string[];
  /** Small lime dot before the label (stopovers). */
  readonly dot?: boolean;
  /** What the tag describes (e.g. "baggage-none"), exposed as data-tag for tests. */
  readonly category?: string;
}
