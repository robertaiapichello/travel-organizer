import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { CAROUSEL_LABELS, optionLabel } from '../labels.constants';
import { type CarouselReveal, CarouselComponent } from './carousel.component';

interface Item {
  id: string;
  text: string;
}

@Component({
  imports: [CarouselComponent],
  template: `
    <app-carousel [items]="items()" [keyOf]="keyOf" label="Rotta" [reveal]="reveal()">
      <ng-template let-item let-index="index">
        <article [attr.data-id]="item.id">
          {{ item.text }} <button type="button">Modifica {{ item.id }}</button>
        </article>
      </ng-template>
    </app-carousel>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {
  readonly items = signal<Item[]>([]);
  readonly reveal = signal<CarouselReveal | null>(null);
  readonly keyOf = (item: Item) => item.id;
}

const items = (...ids: string[]): Item[] => ids.map((id) => ({ id, text: `Card ${id}` }));

describe('CarouselComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let root: HTMLElement;

  async function setup(initial: Item[]): Promise<void> {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.items.set(initial);
    root = fixture.nativeElement as HTMLElement;
    await render();
  }

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const slides = () => [...root.querySelectorAll<HTMLElement>('.slide')];
  const activeId = () =>
    root.querySelector('.slide:not([inert]) article')?.getAttribute('data-id') ?? null;
  const pages = () => [...root.querySelectorAll<HTMLButtonElement>('button.page')];
  const button = (action: 'previous' | 'next') =>
    root.querySelector<HTMLButtonElement>(`button[data-action="${action}"]`)!;
  const status = () => root.querySelector('[data-role="status"]')?.textContent?.trim();
  const press = async (key: string) => {
    root
      .querySelector('.pager')!
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await render();
  };

  describe('with a single slide', () => {
    beforeEach(() => setup(items('a')));

    it('renders the slide without any pager', () => {
      expect(slides()).toHaveLength(1);
      expect(activeId()).toBe('a');
      expect(root.querySelector('.pager')).toBeNull();
      expect(status()).toBeUndefined();
    });
  });

  describe('with several slides', () => {
    beforeEach(() => setup(items('a', 'b', 'c')));

    it('is a labelled region whose slides are labelled "Opzione n di N"', () => {
      const region = root.querySelector('section')!;
      expect(region.getAttribute('aria-roledescription')).toBe(CAROUSEL_LABELS.carousel);
      expect(region.getAttribute('aria-label')).toBe('Rotta');
      expect(slides().map((s) => s.getAttribute('aria-label'))).toEqual([
        optionLabel(0, 3),
        optionLabel(1, 3),
        optionLabel(2, 3),
      ]);
      expect(slides().every((s) => s.getAttribute('role') === 'group')).toBe(true);
    });

    it('shows the first slide; the others are inert (hidden from keyboard and screen readers)', () => {
      expect(activeId()).toBe('a');
      expect(slides().map((s) => s.hasAttribute('inert'))).toEqual([false, true, true]);
    });

    it('has labelled previous / next buttons and numbered pages with aria-current', () => {
      expect(button('previous').getAttribute('aria-label')).toBe(CAROUSEL_LABELS.previous);
      expect(button('next').getAttribute('aria-label')).toBe(CAROUSEL_LABELS.next);
      expect(pages().map((p) => p.textContent?.trim())).toEqual(['1', '2', '3']);
      expect(pages().map((p) => p.getAttribute('aria-label'))).toEqual([
        optionLabel(0, 3),
        optionLabel(1, 3),
        optionLabel(2, 3),
      ]);
      expect(pages().map((p) => p.getAttribute('aria-current'))).toEqual(['true', null, null]);
      expect(status()).toBe(optionLabel(0, 3));
    });

    it('navigates with previous / next, disabled (but focusable) at the ends', async () => {
      expect(button('previous').getAttribute('aria-disabled')).toBe('true');
      button('next').click();
      await render();
      expect(activeId()).toBe('b');
      expect(status()).toBe(optionLabel(1, 3));

      button('next').click();
      await render();
      expect(activeId()).toBe('c');
      expect(button('next').getAttribute('aria-disabled')).toBe('true');

      button('next').click();
      await render();
      expect(activeId()).toBe('c');

      button('previous').click();
      await render();
      expect(activeId()).toBe('b');
    });

    it('jumps to a page and marks it as current', async () => {
      pages()[2].click();
      await render();
      expect(activeId()).toBe('c');
      expect(pages().map((p) => p.getAttribute('aria-current'))).toEqual([null, null, 'true']);
    });

    it('supports the arrow keys, Home and End on the pager, moving focus along', async () => {
      pages()[0].focus();
      await press('ArrowRight');
      expect(activeId()).toBe('b');
      expect(document.activeElement).toBe(pages()[1]);

      await press('End');
      expect(activeId()).toBe('c');
      await press('ArrowRight');
      expect(activeId()).toBe('c');

      await press('Home');
      expect(activeId()).toBe('a');
      await press('ArrowLeft');
      expect(activeId()).toBe('a');
    });

    it('keeps the slide controls (e.g. edit) inside each slide', () => {
      expect(slides()[1].querySelector('button')?.textContent).toContain('Modifica b');
    });
  });

  describe('when the items change', () => {
    beforeEach(() => setup(items('a', 'b', 'c')));

    it('follows the shown item when the items are re-sorted', async () => {
      pages()[1].click();
      await render();
      host.items.set(items('b', 'c', 'a'));
      await render();
      expect(activeId()).toBe('b');
      expect(pages()[0].getAttribute('aria-current')).toBe('true');
    });

    it('shows an added (or edited) item when asked to reveal it', async () => {
      host.items.set(items('a', 'b', 'new', 'c'));
      host.reveal.set({ key: 'new' });
      await render();
      expect(activeId()).toBe('new');
      expect(status()).toBe(optionLabel(2, 4));

      // The same key again (edited twice): a new reveal object shows it again.
      pages()[0].click();
      await render();
      host.reveal.set({ key: 'new' });
      await render();
      expect(activeId()).toBe('new');
    });

    it('ignores a reveal for a key it does not hold', async () => {
      pages()[1].click();
      await render();
      host.reveal.set({ key: 'elsewhere' });
      await render();
      expect(activeId()).toBe('b');
    });

    it('shows the neighbour that took the place of a deleted item', async () => {
      pages()[1].click();
      await render();
      host.items.set(items('a', 'c'));
      await render();
      expect(activeId()).toBe('c');
    });

    it('shows the new last item when the last one is deleted', async () => {
      pages()[2].click();
      await render();
      host.items.set(items('a', 'b'));
      await render();
      expect(activeId()).toBe('b');
    });

    it('hides the pager once a single item is left', async () => {
      host.items.set(items('a'));
      await render();
      expect(root.querySelector('.pager')).toBeNull();
      expect(activeId()).toBe('a');
    });
  });
});
