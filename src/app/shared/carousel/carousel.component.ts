import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  TemplateRef,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CAROUSEL_LABELS, optionLabel } from '../labels.constants';

/** Context of the slide template: the item and its index. */
export interface CarouselSlideContext<T> {
  $implicit: T;
  index: number;
}

/** Asks the carousel to show an item, by key. A new object each time, even for the same key. */
export interface CarouselReveal {
  key: string;
}

/** The shown slide: its key, and its index (used to find a neighbour once it is gone). */
interface Position {
  key: string | undefined;
  index: number;
}

/** Wait after the last scroll event before reading the slide a swipe stopped on. */
const SCROLL_SETTLE_MS = 120;

const sameKeys = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, i) => key === b[i]);

/**
 * A horizontal carousel showing one slide at a time, with previous / next buttons,
 * numbered page buttons and swipe (CSS scroll snap). Slides are rendered from the
 * projected `<ng-template let-item>`; each item is identified by `keyOf`, so the shown
 * slide follows its item when the items are re-sorted, and a removed item gives way to
 * its neighbour. The position is never persisted.
 *
 * Accessibility: a labelled region (aria-roledescription "carosello"), slides labelled
 * "Opzione 2 di 3", hidden slides inert, page buttons with aria-current, arrow keys /
 * Home / End on the pager, and a polite live region announcing the shown slide.
 */
@Component({
  selector: 'app-carousel',
  imports: [NgTemplateOutlet, MatButtonModule, MatIconModule],
  templateUrl: './carousel.component.html',
  styleUrl: './carousel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarouselComponent<T> {
  readonly items = input.required<readonly T[]>();
  readonly keyOf = input.required<(item: T) => string>();
  /** Accessible name of the carousel. */
  readonly label = input.required<string>();
  /** Shows the item with this key (e.g. the destination just added or edited). */
  readonly reveal = input<CarouselReveal | null>(null);

  protected readonly slide =
    contentChild.required<TemplateRef<CarouselSlideContext<T>>>(TemplateRef);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly pages = viewChildren<ElementRef<HTMLButtonElement>>('page');

  protected readonly labels = CAROUSEL_LABELS;
  protected readonly optionLabel = optionLabel;

  protected readonly keys = computed(() => this.items().map(this.keyOf()), { equal: sameKeys });
  protected readonly count = computed(() => this.keys().length);

  /**
   * The shown slide. Its item keeps it when the items change (re-sorted, edited); once
   * its item is gone, the slide that took its index (else the new last one) is shown.
   */
  private readonly position = linkedSignal<readonly string[], Position>({
    source: this.keys,
    computation: (keys, previous) => {
      const prev = previous?.value ?? { key: keys[0], index: 0 };
      const index = prev.key === undefined ? -1 : keys.indexOf(prev.key);
      if (index >= 0) {
        return { key: prev.key, index };
      }
      const neighbour = Math.max(0, Math.min(prev.index, keys.length - 1));
      return { key: keys[neighbour], index: neighbour };
    },
  });

  /** Index of the shown slide. */
  readonly activeIndex = computed(() => this.position().index);

  private scrollTimer: ReturnType<typeof setTimeout> | undefined;
  private scrolledOnce = false;

  constructor() {
    effect(() => {
      const reveal = this.reveal();
      if (reveal) {
        untracked(() => this.showKey(reveal.key));
      }
    });

    // Brings the shown slide into view (buttons, keys, reveal). A swipe has already
    // scrolled there, so nothing happens then.
    afterRenderEffect(() => {
      const index = this.activeIndex();
      const track = this.track().nativeElement;
      const width = track.clientWidth;
      if (!width || Math.round(track.scrollLeft / width) === index) {
        this.scrolledOnce = true;
        return;
      }
      const left = index * width;
      const behavior: ScrollBehavior =
        this.scrolledOnce && !prefersReducedMotion() ? 'smooth' : 'auto';
      this.scrolledOnce = true;
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({ left, behavior });
      } else {
        track.scrollLeft = left;
      }
    });

    inject(DestroyRef).onDestroy(() => clearTimeout(this.scrollTimer));
  }

  /** Shows slide `index` (clamped to the slides). */
  go(index: number): void {
    const keys = this.keys();
    if (!keys.length) {
      return;
    }
    const target = Math.max(0, Math.min(index, keys.length - 1));
    this.position.set({ key: keys[target], index: target });
  }

  protected previous(): void {
    this.go(this.activeIndex() - 1);
  }

  protected next(): void {
    this.go(this.activeIndex() + 1);
  }

  /** Arrow keys, Home and End on the pager; focus follows to the shown page button. */
  protected onPagerKeydown(event: KeyboardEvent): void {
    const last = this.count() - 1;
    const targets: Record<string, number> = {
      ArrowLeft: this.activeIndex() - 1,
      ArrowRight: this.activeIndex() + 1,
      Home: 0,
      End: last,
    };
    if (!(event.key in targets)) {
      return;
    }
    event.preventDefault();
    this.go(targets[event.key]);
    this.pages()[this.activeIndex()]?.nativeElement.focus();
  }

  /** A swipe (or a trackpad scroll): once it stops, shows the slide it stopped on. */
  protected onScroll(): void {
    clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      const track = this.track().nativeElement;
      const width = track.clientWidth;
      if (width) {
        const index = Math.round(track.scrollLeft / width);
        if (index !== this.activeIndex()) {
          this.go(index);
        }
      }
    }, SCROLL_SETTLE_MS);
  }

  private showKey(key: string): void {
    const index = this.keys().indexOf(key);
    if (index >= 0) {
      this.go(index);
    }
  }
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
