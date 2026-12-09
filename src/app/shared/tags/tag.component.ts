import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type { TagView } from './tag.model';

/**
 * The one tag of the app (connection, baggage, trip status): a small label with
 * optional icons and dot, in one of the TagVariant looks. Build TagView values with
 * entryTags() / statusTag(); never style tags with per-colour classes.
 */
@Component({
  selector: 'app-tag',
  imports: [MatIconModule],
  template: `
    @if (tag().dot) {
      <span class="dot" aria-hidden="true"></span>
    }
    @for (icon of tag().icons; track $index) {
      <mat-icon aria-hidden="true">{{ icon }}</mat-icon>
    }
    @if (context(); as context) {
      <span class="app-visually-hidden">{{ context }}: </span>
    }
    <span class="label">{{ tag().label }}</span>
  `,
  styleUrl: './tag.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-tag',
    '[attr.data-variant]': 'tag().variant',
    '[attr.data-tag]': 'tag().category ?? null',
  },
})
export class TagComponent {
  readonly tag = input.required<TagView>();
  /** Read by screen readers before the label (e.g. "Stato"), when the context is not visible. */
  readonly context = input<string>();
}
