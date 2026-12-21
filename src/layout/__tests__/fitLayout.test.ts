import { describe, it, expect } from 'vitest';
import { applyContentFit } from '../fitLayout';
import type { ResolvedPanel } from '../usePagePanels';

function panel(id: string, x: number, y: number, width: number, height: number): ResolvedPanel {
  return {
    definition: { id } as ResolvedPanel['definition'],
    layout: { x, y, width, height, visible: true } as ResolvedPanel['layout'],
  } as ResolvedPanel;
}
const w = (v: number | string) => Number(v);

describe('applyContentFit', () => {
  it('returns the same panels when nothing overflows', () => {
    const panels = [panel('a', 0, 0, 600, 200)];
    expect(applyContentFit(panels, {}, w)).toBe(panels);
  });

  it('grows a panel and pushes the one below, keeping the gap', () => {
    const out = applyContentFit([panel('a', 0, 0, 600, 200), panel('b', 0, 216, 600, 100)], { a: 500 }, w);
    expect(out[0].layout.height).toBe(500);
    expect(out[1].layout.y).toBe(516);
  });

  it('does not move panels beside it, and cascades down a column', () => {
    const out = applyContentFit(
      [panel('a', 0, 0, 300, 100), panel('side', 400, 0, 300, 100), panel('b', 0, 116, 300, 100), panel('c', 0, 232, 300, 100)],
      { a: 300 },
      w,
    );
    expect(out.find((p) => p.definition.id === 'side')?.layout.y).toBe(0);
    expect(out.find((p) => p.definition.id === 'b')?.layout.y).toBe(316);
    expect(out.find((p) => p.definition.id === 'c')?.layout.y).toBe(432);
  });

  it('never shrinks a panel below its layout height', () => {
    const out = applyContentFit([panel('a', 0, 0, 600, 400)], { a: 100 }, w);
    expect(out[0].layout.height).toBe(400);
  });
});
