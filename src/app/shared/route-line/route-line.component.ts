import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { routeLineLabel } from '../labels.constants';

/**
 * "BRI ··········· PRG": two airport codes joined by a dotted line. Read as "Da BRI a
 * PRG" by screen readers (role img), unless it sits inside an aria-hidden block.
 */
@Component({
  selector: 'app-route-line',
  template: `
    <span class="code">{{ from() }}</span>
    <span class="line" aria-hidden="true"></span>
    <span class="code">{{ to() }}</span>
  `,
  styleUrl: './route-line.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'label()',
  },
})
export class RouteLineComponent {
  /** IATA code of the departure airport. */
  readonly from = input.required<string>();
  /** IATA code of the arrival airport. */
  readonly to = input.required<string>();

  protected readonly label = computed(() => routeLineLabel(this.from(), this.to()));
}
