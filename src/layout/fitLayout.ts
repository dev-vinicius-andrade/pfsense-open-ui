import type { ResolvedPanel } from './usePagePanels';

/**
 * View-mode layout fit. Panels have a fixed height, so content taller than its panel gets an
 * inner scrollbar. `fit` holds the height each panel needs (measured from its content); a panel
 * grows to `max(layout.height, fit)` and every panel below it that shares horizontal space is
 * pushed down by the growth, keeping the gap the layout designed between them.
 */
export function applyContentFit(
  panels: ResolvedPanel[],
  fit: Record<string, number>,
  resolveW: (width: number | string) => number,
): ResolvedPanel[] {
  const visible = panels.filter((p) => p.layout.visible);
  if (visible.length === 0 || Object.keys(fit).length === 0) return panels;

  const order = [...visible].sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x);
  const placed: { id: string; x: number; w: number; origY: number; origH: number; y: number; h: number }[] = [];

  for (const p of order) {
    const x = p.layout.x;
    const w = resolveW(p.layout.width);
    const h = Math.max(p.layout.height, fit[p.definition.id] ?? 0);
    let y = p.layout.y;
    for (const q of placed) {
      const overlapsX = x < q.x + q.w && q.x < x + w;
      // Only panels that sat above p in the original layout can push it.
      if (overlapsX && q.origY + q.origH <= p.layout.y + 0.5) {
        const gap = p.layout.y - (q.origY + q.origH);
        y = Math.max(y, q.y + q.h + gap);
      }
    }
    placed.push({ id: p.definition.id, x, w, origY: p.layout.y, origH: p.layout.height, y, h });
  }

  const byId = new Map(placed.map((p) => [p.id, p]));
  return panels.map((p) => {
    const m = byId.get(p.definition.id);
    if (!m || (m.y === p.layout.y && m.h === p.layout.height)) return p;
    return { ...p, layout: { ...p.layout, y: m.y, height: m.h } };
  });
}
