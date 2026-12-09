import { TestBed } from '@angular/core/testing';
import { routeLineLabel } from '../labels.constants';
import { RouteLineComponent } from './route-line.component';

describe('RouteLineComponent', () => {
  it('shows the two codes joined by a decorative line, and reads as a route', async () => {
    const fixture = TestBed.createComponent(RouteLineComponent);
    fixture.componentRef.setInput('from', 'BRI');
    fixture.componentRef.setInput('to', 'PRG');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect([...el.querySelectorAll('.code')].map((c) => c.textContent)).toEqual(['BRI', 'PRG']);
    expect(el.querySelector('.line')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe(routeLineLabel('BRI', 'PRG'));
  });
});
