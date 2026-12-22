import { describe, it, expect } from 'vitest';
import {
  EDIT_CANVAS_MOBILE_BREAKPOINT,
  PANEL_INSPECTOR_WIDTH,
  inspectorReserve,
  preparePanelsForSave,
} from '../editModeLayout';
import { resolvePanelX } from '../resolveWidth';
import type { PanelLayout } from '../types';

const open = { editMode: true, hasSelection: true, isMobile: false, containerWidth: 1400 };

describe('inspectorReserve', () => {
  it('reserves the editor width when a panel is selected in edit mode', () => {
    expect(inspectorReserve(open)).toBe(PANEL_INSPECTOR_WIDTH);
  });

  it('reserves nothing outside edit mode, without a selection, or on mobile', () => {
    expect(inspectorReserve({ ...open, editMode: false })).toBe(0);
    expect(inspectorReserve({ ...open, hasSelection: false })).toBe(0);
    expect(inspectorReserve({ ...open, isMobile: true })).toBe(0);
  });

  it('reserves nothing when the remaining canvas would drop into the stacked view', () => {
    const edge = PANEL_INSPECTOR_WIDTH + EDIT_CANVAS_MOBILE_BREAKPOINT;
    expect(inspectorReserve({ ...open, containerWidth: edge })).toBe(PANEL_INSPECTOR_WIDTH);
    expect(inspectorReserve({ ...open, containerWidth: edge - 1 })).toBe(0);
  });
});

const base = (over: Partial<PanelLayout>): PanelLayout => ({
  id: 'p',
  x: 0,
  y: 0,
  width: '50%',
  height: 200,
  visible: true,
  ...over,
});

describe('preparePanelsForSave', () => {
  const width = 1000;
  const right = base({ id: 'right', x: 0, xPct: 50 });
  const left = base({ id: 'left', x: 0 });
  const resolvedRightX = resolvePanelX(0, 50, width);

  it('keeps percent placement for a panel whose left edge did not move', () => {
    const [saved] = preparePanelsForSave([{ ...right, x: resolvedRightX, height: 300 }], [right], width);
    expect(saved).toMatchObject({ id: 'right', x: 0, xPct: 50, height: 300 });
  });

  it('stores a moved panel in pixels', () => {
    const [saved] = preparePanelsForSave([{ ...right, x: resolvedRightX + 32 }], [right], width);
    expect(saved.x).toBe(resolvedRightX + 32);
    expect(saved.xPct).toBeUndefined();
  });

  it('leaves pixel-placed panels in pixels', () => {
    const [saved] = preparePanelsForSave([{ ...left, x: 48 }], [left], width);
    expect(saved).toMatchObject({ id: 'left', x: 48 });
    expect(saved.xPct).toBeUndefined();
  });

  it('drops percent placement for a panel unknown to the stored layout', () => {
    const [saved] = preparePanelsForSave([{ ...right, x: resolvedRightX }], [], width);
    expect(saved.xPct).toBeUndefined();
  });
});
