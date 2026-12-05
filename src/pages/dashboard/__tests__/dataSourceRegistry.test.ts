import { describe, it, expect } from 'vitest';
import {
  DATA_SOURCE_REGISTRY,
  getDataSourceById,
  getDataSourcesByCategory,
} from '../dataSourceRegistry';
import { WIDGET_REGISTRY, getWidgetById, CATEGORY_LABELS } from '../widgetRegistry';

describe('dataSourceRegistry', () => {
  it('has no duplicate data source ids', () => {
    const ids = DATA_SOURCE_REGISTRY.map((ds) => ds.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has no duplicate endpoints per responseShape conflict', () => {
    // same endpoint reused is fine, but ids + labels must be unique
    const labels = DATA_SOURCE_REGISTRY.map((ds) => ds.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('every entry has required fields and GET method', () => {
    for (const ds of DATA_SOURCE_REGISTRY) {
      expect(ds.id).toMatch(/^[a-z0-9-]+$/);
      expect(ds.endpoint).toMatch(/^\//);
      expect(ds.method).toBe('GET');
      expect(ds.category).toBeTruthy();
      expect(Object.keys(ds.responseShape).length).toBeGreaterThan(0);
    }
  });

  it('getDataSourceById resolves known ids and undefined for unknown', () => {
    expect(getDataSourceById('system-cpu')?.label).toBe('CPU Usage');
    expect(getDataSourceById('nope')).toBeUndefined();
  });

  it('groups sources by category', () => {
    const map = getDataSourcesByCategory();
    expect(map.get('system')!.every((ds) => ds.category === 'system')).toBe(true);
    const total = [...map.values()].reduce((n, list) => n + list.length, 0);
    expect(total).toBe(DATA_SOURCE_REGISTRY.length);
  });
});

describe('widgetRegistry', () => {
  it('has no duplicate widget ids', () => {
    const ids = WIDGET_REGISTRY.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('orders are unique and positive', () => {
    const orders = WIDGET_REGISTRY.map((w) => w.defaultOrder);
    expect(new Set(orders).size).toBe(orders.length);
    expect(orders.every((o) => o > 0)).toBe(true);
  });

  it('categories are within the whitelist', () => {
    for (const w of WIDGET_REGISTRY) {
      expect(w.category).toBeOneOf(Object.keys(CATEGORY_LABELS));
    }
  });

  it('getWidgetById resolves known ids', () => {
    expect(getWidgetById('system-stats')?.title).toBe('System Stats');
    expect(getWidgetById('missing')).toBeUndefined();
  });
});
