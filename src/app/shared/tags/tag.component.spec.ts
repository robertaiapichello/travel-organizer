import { TestBed } from '@angular/core/testing';
import { TagComponent } from './tag.component';
import type { TagView } from './tag.model';

describe('TagComponent', () => {
  async function render(tag: TagView, context?: string) {
    const fixture = TestBed.createComponent(TagComponent);
    fixture.componentRef.setInput('tag', tag);
    if (context) {
      fixture.componentRef.setInput('context', context);
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the label with its variant, icons and category', async () => {
    const el = await render({
      key: 'baggage',
      label: 'Bagaglio a mano e da stiva',
      variant: 'outline',
      icons: ['backpack', 'luggage'],
      category: 'baggage-both',
    });

    expect(el.classList).toContain('app-tag');
    expect(el.dataset['variant']).toBe('outline');
    expect(el.dataset['tag']).toBe('baggage-both');
    expect(el.querySelector('.label')?.textContent).toBe('Bagaglio a mano e da stiva');
    const icons = [...el.querySelectorAll('mat-icon')];
    expect(icons.map((i) => i.textContent?.trim())).toEqual(['backpack', 'luggage']);
    expect(icons.every((i) => i.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(el.querySelector('.dot')).toBeNull();
  });

  it('shows the decorative dot, and a context for screen readers', async () => {
    const el = await render(
      { key: 'connection', label: '1 scalo', variant: 'outline', icons: [], dot: true },
      'Stato',
    );
    expect(el.querySelector('.dot')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.app-visually-hidden')?.textContent).toBe('Stato: ');
    expect(el.hasAttribute('data-tag')).toBe(false);
  });
});
