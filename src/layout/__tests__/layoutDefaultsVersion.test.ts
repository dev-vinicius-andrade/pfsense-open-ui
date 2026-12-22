import { describe, expect, it } from 'vitest';
import { currentDefaultsVersion, isLayoutOutdated } from '../layoutDefaultsVersion';

describe('layoutDefaultsVersion', () => {
  it('flags a dashboard layout saved before versioning', () => {
    expect(isLayoutOutdated('dashboard', {})).toBe(true);
    expect(isLayoutOutdated('dashboard', { defaultsVersion: 1 })).toBe(true);
  });
  it('does not flag current layouts, other pages, or no saved layout', () => {
    expect(isLayoutOutdated('dashboard', { defaultsVersion: currentDefaultsVersion('dashboard') })).toBe(false);
    expect(isLayoutOutdated('firewall', {})).toBe(false);
    expect(isLayoutOutdated('dashboard', null)).toBe(false);
  });
});
