import { describe, it, expect } from 'vitest';
import {
  buildGalleryItems,
  categoryLabel,
  filterGalleryItems,
  galleryCategories,
  groupGalleryItems,
  type GalleryItem,
} from '../widgetGallery';
import type { PanelDefinition, PanelLayout } from '../types';

function panel(id: string, category: string, visible: boolean, description = ''): {
  definition: PanelDefinition;
  layout: PanelLayout;
} {
  return {
    definition: {
      id,
      title: id.toUpperCase(),
      description,
      component: null as unknown as PanelDefinition['component'],
      defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
      category,
    },
    layout: { id, x: 0, y: 0, width: 100, height: 100, visible },
  };
}

const items: GalleryItem[] = buildGalleryItems([
  panel('gateways', 'network', true, 'Gateway monitoring status'),
  panel('services', 'services', false, 'Running services status'),
  panel('interfaces', 'network', false, 'Interface status and traffic'),
  panel('stats', 'system', true, 'CPU, memory, disk usage'),
]);

describe('buildGalleryItems', () => {
  it('maps definitions and visibility to cards in order', () => {
    expect(items.map((i) => [i.id, i.status])).toEqual([
      ['gateways', 'visible'],
      ['services', 'hidden'],
      ['interfaces', 'hidden'],
      ['stats', 'visible'],
    ]);
    expect(items[0]).toMatchObject({ title: 'GATEWAYS', description: 'Gateway monitoring status', category: 'network' });
  });
});

describe('galleryCategories', () => {
  it('returns distinct sorted categories without blanks', () => {
    const withBlank = [...items, { ...items[0], id: 'x', category: '' }];
    expect(galleryCategories(withBlank)).toEqual(['network', 'services', 'system']);
  });

  it('is empty for no items', () => {
    expect(galleryCategories([])).toEqual([]);
  });
});

describe('categoryLabel', () => {
  it('capitalises words and upper-cases acronyms', () => {
    expect(categoryLabel('network')).toBe('Network');
    expect(categoryLabel('vpn')).toBe('VPN');
    expect(categoryLabel('core-views')).toBe('Core Views');
  });
});

describe('filterGalleryItems', () => {
  it('keeps everything for an empty filter', () => {
    expect(filterGalleryItems(items, { query: '  ', category: null })).toHaveLength(4);
  });

  it('matches title, description and category case-insensitively', () => {
    expect(filterGalleryItems(items, { query: 'GATE', category: null }).map((i) => i.id)).toEqual(['gateways']);
    expect(filterGalleryItems(items, { query: 'memory', category: null }).map((i) => i.id)).toEqual(['stats']);
    expect(filterGalleryItems(items, { query: 'network', category: null }).map((i) => i.id)).toEqual([
      'gateways',
      'interfaces',
    ]);
  });

  it('requires every query word to match', () => {
    expect(filterGalleryItems(items, { query: 'status traffic', category: null }).map((i) => i.id)).toEqual([
      'interfaces',
    ]);
    expect(filterGalleryItems(items, { query: 'status nope', category: null })).toEqual([]);
  });

  it('filters by category and combines with the query', () => {
    expect(filterGalleryItems(items, { query: '', category: 'network' }).map((i) => i.id)).toEqual([
      'gateways',
      'interfaces',
    ]);
    expect(filterGalleryItems(items, { query: 'traffic', category: 'system' })).toEqual([]);
  });
});

describe('groupGalleryItems', () => {
  it('splits hidden and visible, keeping order', () => {
    const groups = groupGalleryItems(items);
    expect(groups.hidden.map((i) => i.id)).toEqual(['services', 'interfaces']);
    expect(groups.visible.map((i) => i.id)).toEqual(['gateways', 'stats']);
  });
});
