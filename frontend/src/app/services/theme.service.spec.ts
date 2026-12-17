import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  const create = () => TestBed.inject(ThemeService);

  it('toggles the data-theme attribute and dark class on <html> and persists the choice', () => {
    const service = create();
    service.set('light');
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    service.toggle();
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('aether-theme')).toBe('dark');
  });

  it('restores a saved preference on startup', () => {
    localStorage.setItem('aether-theme', 'dark');
    expect(create().theme()).toBe('dark');
  });
});
