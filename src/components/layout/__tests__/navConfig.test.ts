import { describe, it, expect } from 'vitest';
import { DEFAULT_NAV_ITEMS, resolveNavLabel, resolveNavOrder } from '../navConfig';
import { getCategoryLabel, getPageById } from '../pageRegistry';

describe('nav labels', () => {
  it('shows pfSense administration as "System" while keeping the `settings` id', () => {
    const item = DEFAULT_NAV_ITEMS.find((n) => n.path === '/system');
    expect(item).toMatchObject({ id: 'settings', label: 'System' });
    expect(getPageById('settings')?.label).toBe('System');
    expect(getCategoryLabel('settings')).toBe('System');
    expect(getCategoryLabel('ui-preferences')).toBe('UI Preferences');
  });

  it('resolves the custom label first, then the default label, then the id', () => {
    expect(resolveNavLabel('settings')).toBe('System');
    expect(resolveNavLabel('settings', { settings: 'Admin' })).toBe('Admin');
    expect(resolveNavLabel('vpn', { settings: 'Admin' })).toBe('VPN');
    expect(resolveNavLabel('nat', { nat: '   ' })).toBe('NAT');
    expect(resolveNavLabel('unknown-id')).toBe('unknown-id');
  });
});

describe('resolveNavOrder', () => {
  const ids = (order?: string[]) => resolveNavOrder(order).map((n) => n.id);

  it('uses the default order when nothing is saved', () => {
    expect(ids()).toEqual(DEFAULT_NAV_ITEMS.map((n) => n.id));
  });

  it('keeps the saved order, skips unknown ids and appends items the order misses', () => {
    const result = ids(['vpn', 'system', 'dashboard', 'vpn']);
    expect(result.slice(0, 2)).toEqual(['vpn', 'dashboard']);
    expect(result).not.toContain('system');
    expect(result).toHaveLength(DEFAULT_NAV_ITEMS.length);
    expect(new Set(result).size).toBe(DEFAULT_NAV_ITEMS.length);
  });
});
