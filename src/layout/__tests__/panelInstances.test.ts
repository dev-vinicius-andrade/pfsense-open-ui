import { describe, it, expect } from 'vitest';
import {
  addInstanceToLayout,
  createInstance,
  createInstanceId,
  isInstanceId,
  nextPanelY,
  parseInstanceRef,
  removeInstanceFromLayout,
  sanitizeInstances,
  widgetRef,
  withoutInstance,
} from '../panelInstances';
import type { PageLayout, PanelLayout } from '../types';

/** Deterministic random source cycling through `values`. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function entry(id: string, y: number, height: number, visible = true): PanelLayout {
  return { id, x: 0, y, width: 400, height, visible };
}

function page(overrides: Partial<PageLayout> = {}): PageLayout {
  return {
    pageId: 'p',
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    panels: [],
    updatedAt: 0,
    ...overrides,
  };
}

describe('parseInstanceRef', () => {
  it('reads built-in panel refs and widget refs', () => {
    expect(parseInstanceRef('dashboard:gateways')).toEqual({ kind: 'panel', sourcePageId: 'dashboard', panelId: 'gateways' });
    expect(parseInstanceRef('custom:abc:panel')).toEqual({ kind: 'panel', sourcePageId: 'custom', panelId: 'abc:panel' });
    expect(parseInstanceRef(widgetRef('w1'))).toEqual({ kind: 'widget', widgetId: 'w1' });
  });

  it('rejects malformed refs', () => {
    for (const ref of ['', 'gateways', ':gateways', 'dashboard:', 'widget:', 'x'.repeat(300) + ':y']) {
      expect(parseInstanceRef(ref)).toBeUndefined();
    }
    expect(parseInstanceRef(42 as unknown as string)).toBeUndefined();
  });
});

describe('instance ids', () => {
  it('recognises the instance prefix only', () => {
    expect(isInstanceId('inst-abc')).toBe(true);
    expect(isInstanceId('inst-')).toBe(false);
    expect(isInstanceId('gateways')).toBe(false);
    expect(isInstanceId('instances')).toBe(false);
  });

  it('builds ids from the injected random source', () => {
    expect(createInstanceId([], () => 0)).toBe('inst-aaaaaaaa');
    expect(createInstanceId([], () => 0.999)).toBe('inst-99999999');
  });

  it('never returns a taken id', () => {
    const random = sequence(0, 0, 0, 0, 0, 0, 0, 0, 0.5);
    const id = createInstanceId(['inst-aaaaaaaa'], random);
    expect(id).not.toBe('inst-aaaaaaaa');
    expect(isInstanceId(id)).toBe(true);
  });

  it('still finds a free id when the random source is stuck', () => {
    expect(createInstanceId(['inst-aaaaaaaa'], () => 0)).toBe('inst-1');
    expect(createInstanceId(['inst-aaaaaaaa', 'inst-1'], () => 0)).toBe('inst-2');
  });
});

describe('createInstance / withoutInstance', () => {
  it('creates an instance with a unique id and a trimmed title', () => {
    const existing = [{ id: 'inst-aaaaaaaa', ref: 'dashboard:gateways' }];
    const instance = createInstance('dashboard:gateways', existing, { title: '  WAN gateways ', random: () => 0 });
    expect(instance).toEqual({ id: 'inst-1', ref: 'dashboard:gateways', title: 'WAN gateways' });
  });

  it('avoids extra taken ids and omits a blank title', () => {
    const instance = createInstance(widgetRef('w'), [], { title: '   ', takenIds: ['inst-aaaaaaaa'], random: () => 0 });
    expect(instance).toEqual({ id: 'inst-1', ref: 'widget:w' });
  });

  it('refuses a malformed ref', () => {
    expect(createInstance('nonsense', [])).toBeUndefined();
  });

  it('removes by id', () => {
    const list = [
      { id: 'inst-a', ref: 'a:b' },
      { id: 'inst-b', ref: 'a:c' },
    ];
    expect(withoutInstance(list, 'inst-a')).toEqual([{ id: 'inst-b', ref: 'a:c' }]);
    expect(withoutInstance(list, 'inst-x')).toEqual(list);
  });
});

describe('sanitizeInstances', () => {
  it('keeps valid entries and drops everything else without throwing', () => {
    const stored = [
      { id: 'inst-a', ref: 'dashboard:gateways', title: 'Copy' },
      { id: 'inst-a', ref: 'dashboard:health' }, // duplicate id
      { id: 'gateways', ref: 'dashboard:gateways' }, // not an instance id
      { id: 'inst-b', ref: 'broken' }, // malformed ref
      { id: 'inst-c', ref: 'widget:w1', title: 7 }, // bad title is dropped, entry kept
      null,
      'inst-d',
      { ref: 'dashboard:x' },
    ];
    expect(sanitizeInstances(stored)).toEqual([
      { id: 'inst-a', ref: 'dashboard:gateways', title: 'Copy' },
      { id: 'inst-c', ref: 'widget:w1' },
    ]);
  });

  it('treats a non-array as no instances', () => {
    expect(sanitizeInstances(undefined)).toEqual([]);
    expect(sanitizeInstances({ id: 'inst-a' })).toEqual([]);
  });
});

describe('nextPanelY', () => {
  it('is 0 on an empty page and below the lowest visible panel otherwise', () => {
    expect(nextPanelY([])).toBe(0);
    expect(nextPanelY([entry('a', 0, 200), entry('b', 100, 300)])).toBe(416);
  });

  it('ignores hidden panels', () => {
    expect(nextPanelY([entry('a', 0, 200), entry('b', 900, 300, false)])).toBe(216);
  });
});

describe('addInstanceToLayout / removeInstanceFromLayout', () => {
  const instance = { id: 'inst-a', ref: 'dashboard:gateways' };

  it('adds the instance and its layout entry', () => {
    const before = page({ panels: [entry('gateways', 0, 200)] });
    const after = addInstanceToLayout(before, instance, entry('ignored-id', 216, 240));
    expect(after.instances).toEqual([instance]);
    expect(after.panels).toEqual([entry('gateways', 0, 200), entry('inst-a', 216, 240)]);
    expect(before.instances).toBeUndefined();
  });

  it('removes the instance and its layout entry, dropping an empty list', () => {
    const before = page({ instances: [instance], panels: [entry('gateways', 0, 200), entry('inst-a', 216, 240)] });
    const after = removeInstanceFromLayout(before, 'inst-a');
    expect(after.instances).toBeUndefined();
    expect(after.panels).toEqual([entry('gateways', 0, 200)]);
  });

  it('keeps the other instances', () => {
    const other = { id: 'inst-b', ref: 'widget:w' };
    const after = removeInstanceFromLayout(page({ instances: [instance, other] }), 'inst-a');
    expect(after.instances).toEqual([other]);
  });

  it('returns the same layout when there is no such instance', () => {
    const before = page({ instances: [instance] });
    expect(removeInstanceFromLayout(before, 'inst-zzz')).toBe(before);
    expect(removeInstanceFromLayout(page(), 'inst-a')).toEqual(page());
  });
});
