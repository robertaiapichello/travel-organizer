import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FileDeliveryService } from './file-delivery.service';

describe('FileDeliveryService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('delivers through deliverFile with the document and its window (downloads in jsdom, a desktop)', async () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    Object.assign(URL, {
      createObjectURL: () => 'blob:test-url',
      revokeObjectURL: () => undefined,
    });

    const outcome = await TestBed.inject(FileDeliveryService).deliver(
      new Blob(['{}'], { type: 'application/json' }),
      'viaggio.json',
    );

    expect(outcome).toBe('downloaded');
    expect(clicked).toHaveLength(1);
    expect(clicked[0].ownerDocument).toBe(TestBed.inject(DOCUMENT));
    expect(clicked[0].download).toBe('viaggio.json');
  });
});
