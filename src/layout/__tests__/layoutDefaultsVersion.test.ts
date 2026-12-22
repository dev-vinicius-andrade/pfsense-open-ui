import { describe, expect, it } from 'vitest';
import { currentDefaultsVersion, isLayoutOutdated } from '../layoutDefaultsVersion';

describe('layoutDefaultsVersion', () => {
  it('flags a dashboard layout saved before versioning', () => {
    expect(isLayoutOutdated('dashboard', {})).toBe(true);
    expect(isLayoutOutdated('dashboard', { defaultsVersion: 1 })).toBe(true);
  });
  it('flags a firewall rules layout saved before the compact default', () => {
    expect(isLayoutOutdated('firewall', { defaultsVersion: 1 })).toBe(true);
    expect(isLayoutOutdated('firewall', { defaultsVersion: currentDefaultsVersion('firewall') })).toBe(false);
  });
  it('does not flag current layouts, other pages, or no saved layout', () => {
    expect(isLayoutOutdated('dashboard', { defaultsVersion: currentDefaultsVersion('dashboard') })).toBe(false);
    expect(isLayoutOutdated('aliases', {})).toBe(false);
    expect(isLayoutOutdated('dashboard', null)).toBe(false);
  });
});
