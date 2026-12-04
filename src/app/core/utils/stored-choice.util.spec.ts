import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  readStoredChoice,
  STORAGE_PREFIX,
  storedChoice,
  writeStoredChoice,
} from './stored-choice.util';

const VIEWS = ['cards', 'table'] as const;

describe('stored choices', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('reads a stored allowed value, else the fallback', () => {
    expect(readStoredChoice('view', VIEWS, 'cards')).toBe('cards');

    localStorage.setItem(`${STORAGE_PREFIX}view`, 'table');
    expect(readStoredChoice('view', VIEWS, 'cards')).toBe('table');

    localStorage.setItem(`${STORAGE_PREFIX}view`, 'something-else');
    expect(readStoredChoice('view', VIEWS, 'cards')).toBe('cards');
  });

  it('falls back when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(readStoredChoice('view', VIEWS, 'cards')).toBe('cards');
    expect(() => writeStoredChoice('view', 'table')).not.toThrow();
  });

  it('storedChoice() starts from storage and writes every change back', () => {
    localStorage.setItem(`${STORAGE_PREFIX}view`, 'table');

    @Component({ template: '' })
    class HostComponent {
      readonly view = storedChoice('view', VIEWS, 'cards');
    }
    const fixture = TestBed.createComponent(HostComponent);
    const view = fixture.componentInstance.view;
    expect(view()).toBe('table');

    view.set('cards');
    TestBed.tick();
    expect(localStorage.getItem(`${STORAGE_PREFIX}view`)).toBe('cards');
  });
});
