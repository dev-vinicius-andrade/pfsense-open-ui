import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_VIEW_ID,
  MAX_VIEW_NAME_LENGTH,
  activeViewName,
  deleteView,
  duplicateView,
  isLayoutViewsStorageKey,
  loadViewsState,
  parseViews,
  renameView,
  saveCurrentAsView,
  switchView,
  uniqueCopyName,
  validateViewName,
} from '../layoutViews';
import type { PageLayout } from '../types';

const PAGE = 'views-test';
const MAIN = `pfsense-layout-${PAGE}`;

function layout(x: number): PageLayout {
  return {
    pageId: PAGE,
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    updatedAt: 1,
    panels: [{ id: 'a', x, y: 0, width: 400, height: 200, visible: true }],
  };
}

const defaultLayout = layout(0);

function setMain(l: PageLayout) {
  localStorage.setItem(MAIN, JSON.stringify(l));
}

function mainX(): number | null {
  const raw = localStorage.getItem(MAIN);
  return raw ? (JSON.parse(raw) as PageLayout).panels[0].x : null;
}

function mustOk<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(`expected ok: ${JSON.stringify(result)}`);
  return result as Extract<T, { ok: true }>;
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('layoutViews', () => {
  it('starts on the Default pseudo-view with no saved views', () => {
    const state = loadViewsState(PAGE);
    expect(state).toEqual({ views: [], activeId: DEFAULT_VIEW_ID });
    expect(activeViewName(state)).toBe('Default');
  });

  it('saves the current layout as a view and activates it', () => {
    setMain(layout(100));
    const { view, state } = mustOk(saveCurrentAsView(PAGE, '  Night shift  ', defaultLayout));
    expect(view?.name).toBe('Night shift');
    expect(view?.layout.panels[0].x).toBe(100);
    expect(state.activeId).toBe(view?.id);
    expect(loadViewsState(PAGE)).toEqual(state);
    // The main key is the active view's layout and is left as it was.
    expect(mainX()).toBe(100);
  });

  it('uses the fallback (page default) when nothing is stored in the main key', () => {
    const { view } = mustOk(saveCurrentAsView(PAGE, 'From default', layout(7)));
    expect(view?.layout.panels[0].x).toBe(7);
  });

  it('switching keeps edits made in the view being left (round trip)', () => {
    setMain(layout(100));
    const a = mustOk(saveCurrentAsView(PAGE, 'A', defaultLayout)).view!;
    // Edit while A is active: the renderer saves into the main key.
    setMain(layout(150));
    const b = mustOk(saveCurrentAsView(PAGE, 'B', defaultLayout)).view!;
    setMain(layout(300));

    mustOk(switchView(PAGE, a.id, defaultLayout));
    expect(mainX()).toBe(150);
    setMain(layout(175)); // edit A again

    mustOk(switchView(PAGE, b.id, defaultLayout));
    expect(mainX()).toBe(300); // B kept the edit made before leaving it

    mustOk(switchView(PAGE, a.id, defaultLayout));
    expect(mainX()).toBe(175); // A kept its latest edit
  });

  it('switching to Default clears the main key, and Default edits are not kept', () => {
    setMain(layout(100));
    const a = mustOk(saveCurrentAsView(PAGE, 'A', defaultLayout)).view!;
    mustOk(switchView(PAGE, DEFAULT_VIEW_ID, defaultLayout));
    expect(localStorage.getItem(MAIN)).toBeNull();
    expect(localStorage.getItem(`pfsense-layout-active-${PAGE}`)).toBeNull();
    setMain(layout(999)); // edit while on Default
    mustOk(switchView(PAGE, a.id, defaultLayout));
    expect(mainX()).toBe(100);
    mustOk(switchView(PAGE, DEFAULT_VIEW_ID, defaultLayout));
    expect(loadViewsState(PAGE).views.find((v) => v.id === a.id)?.layout.panels[0].x).toBe(100);
  });

  it('rejects unknown view ids', () => {
    expect(switchView(PAGE, 'nope').ok).toBe(false);
    expect(renameView(PAGE, 'nope', 'x').ok).toBe(false);
    expect(deleteView(PAGE, 'nope').ok).toBe(false);
    expect(duplicateView(PAGE, 'nope').ok).toBe(false);
  });

  it('keeps names unique per page (case-insensitive), trimmed and within the limit', () => {
    mustOk(saveCurrentAsView(PAGE, 'Ops', defaultLayout));
    expect(saveCurrentAsView(PAGE, ' ops ', defaultLayout)).toEqual({ ok: false, error: 'A view with this name already exists.' });
    expect(saveCurrentAsView(PAGE, '   ', defaultLayout).ok).toBe(false);
    expect(saveCurrentAsView(PAGE, 'default', defaultLayout).ok).toBe(false);
    expect(saveCurrentAsView(PAGE, 'x'.repeat(MAX_VIEW_NAME_LENGTH + 1), defaultLayout).ok).toBe(false);
    expect(saveCurrentAsView(PAGE, 'x'.repeat(MAX_VIEW_NAME_LENGTH), defaultLayout).ok).toBe(true);
    // Another page may reuse the name.
    expect(saveCurrentAsView('other-page', 'Ops', defaultLayout).ok).toBe(true);
  });

  it('renames a view, allowing a case change of its own name', () => {
    const a = mustOk(saveCurrentAsView(PAGE, 'Ops', defaultLayout)).view!;
    mustOk(saveCurrentAsView(PAGE, 'Lab', defaultLayout));
    expect(renameView(PAGE, a.id, 'lab').ok).toBe(false);
    mustOk(renameView(PAGE, a.id, ' OPS '));
    expect(loadViewsState(PAGE).views.find((v) => v.id === a.id)?.name).toBe('OPS');
  });

  it('deleting the active view falls back to Default; deleting another keeps the active one', () => {
    setMain(layout(100));
    const a = mustOk(saveCurrentAsView(PAGE, 'A', defaultLayout)).view!;
    const b = mustOk(saveCurrentAsView(PAGE, 'B', defaultLayout)).view!;
    mustOk(deleteView(PAGE, a.id));
    expect(loadViewsState(PAGE).activeId).toBe(b.id);
    expect(mainX()).toBe(100);

    const { state } = mustOk(deleteView(PAGE, b.id));
    expect(state).toEqual({ views: [], activeId: DEFAULT_VIEW_ID });
    expect(localStorage.getItem(MAIN)).toBeNull();
    expect(localStorage.getItem(`pfsense-layout-views-${PAGE}`)).toBeNull();
  });

  it('duplicates a view (the active one as it is on screen) without activating the copy', () => {
    setMain(layout(100));
    const a = mustOk(saveCurrentAsView(PAGE, 'A', defaultLayout)).view!;
    setMain(layout(120));
    const copy = mustOk(duplicateView(PAGE, a.id, defaultLayout)).view!;
    expect(copy.name).toBe('A copy');
    expect(copy.layout.panels[0].x).toBe(120);
    expect(mustOk(duplicateView(PAGE, a.id, defaultLayout)).view!.name).toBe('A copy 2');
    expect(loadViewsState(PAGE).activeId).toBe(a.id);
  });

  it('tolerates corrupt or malformed stored data', () => {
    localStorage.setItem(`pfsense-layout-views-${PAGE}`, '{not json');
    localStorage.setItem(`pfsense-layout-active-${PAGE}`, 'ghost');
    expect(loadViewsState(PAGE)).toEqual({ views: [], activeId: DEFAULT_VIEW_ID });

    expect(parseViews('{"a":1}')).toEqual([]);
    const parsed = parseViews(
      JSON.stringify([
        { id: 'ok', name: 'Ok', layout: layout(1), createdAt: 5 },
        { id: 'ok', name: 'Dupe id', layout: layout(1) },
        { id: 'no-layout', name: 'Bad' },
        { id: 'bad-panels', name: 'Bad', layout: { panels: 'x' } },
        { id: 'default', name: 'Reserved id', layout: layout(1) },
        { name: 'No id', layout: layout(1) },
        null,
        'str',
      ]),
    );
    expect(parsed.map((v) => v.id)).toEqual(['ok']);

    // A corrupt main key falls back to the given layout when saving a view.
    localStorage.setItem(MAIN, '{broken');
    expect(mustOk(saveCurrentAsView(PAGE, 'Recovered', layout(3))).view!.layout.panels[0].x).toBe(3);
  });

  it('reports storage failures instead of throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = saveCurrentAsView(PAGE, 'Full', defaultLayout);
    expect(result.ok).toBe(false);
  });

  it('pure helpers', () => {
    expect(validateViewName([], 'Fine')).toBeNull();
    const long = 'y'.repeat(MAX_VIEW_NAME_LENGTH);
    const name = uniqueCopyName([], long);
    expect(name.length).toBeLessThanOrEqual(MAX_VIEW_NAME_LENGTH);
    expect(name.endsWith(' copy')).toBe(true);
    expect(isLayoutViewsStorageKey('pfsense-layout-views-dashboard')).toBe(true);
    expect(isLayoutViewsStorageKey('pfsense-layout-active-dashboard')).toBe(true);
    expect(isLayoutViewsStorageKey('pfsense-layout-dashboard')).toBe(false);
  });
});
