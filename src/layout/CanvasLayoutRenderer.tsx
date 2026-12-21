import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { PanelWrapper } from './PanelWrapper';
import type { ResolvedPanel } from './usePagePanels';
import type { PageLayout } from './types';
import { applyContentFit } from './fitLayout';

interface CanvasLayoutRendererProps {
  resolvedPanels: ResolvedPanel[];
  pageLayout: PageLayout;
  isEditMode: boolean;
  containerWidth: number;
}

const MOBILE_BREAKPOINT = 768;
const CANVAS_PADDING_BOTTOM = 48;
const PANEL_GAP = 16;
// Panels that grow to fit their content stop here; anything longer scrolls inside the panel.
const MAX_FIT_HEIGHT = 1600;

/**
 * Wraps one absolutely positioned panel. In view mode it watches the panel's scrollable content
 * and reports the height the panel needs, so content is never hidden behind an inner scrollbar.
 */
function FitSlot({
  id,
  isEditMode,
  onFit,
  children,
  ...boxProps
}: {
  id: string;
  isEditMode: boolean;
  onFit: (id: string, height: number) => void;
  children: React.ReactNode;
} & React.ComponentProps<typeof Box>) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const slot = ref.current;
    if (!slot || isEditMode) return undefined;
    const content = slot.querySelector<HTMLElement>('[data-panel-content]');
    if (!content) return undefined;
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const overflow = content.scrollHeight - content.clientHeight;
        if (overflow > 3) onFit(id, Math.min(MAX_FIT_HEIGHT, slot.offsetHeight + overflow));
      });
    };
    const ro = new ResizeObserver(check);
    ro.observe(content);
    for (const child of Array.from(content.children)) ro.observe(child);
    const mo = new MutationObserver(() => {
      for (const child of Array.from(content.children)) ro.observe(child);
      check();
    });
    mo.observe(content, { childList: true, subtree: true });
    check();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, [id, isEditMode, onFit]);

  return (
    <Box ref={ref} {...boxProps}>
      {children}
    </Box>
  );
}

function resolveWidth(width: number | string, containerWidth: number): number | string {
  if (typeof width === 'string') {
    if (width.endsWith('%')) {
      const pct = parseFloat(width) / 100;
      return Math.round(containerWidth * pct);
    }
    return width;
  }
  return width;
}

/**
 * Detects overlapping visible panels and auto-stacks them vertically
 * when they share the same (x, y) origin. This prevents panels that
 * are defined with identical default positions (e.g., tab-like pages
 * where only one panel is meant to be visible) from stacking on top
 * of each other when multiple are toggled visible simultaneously.
 *
 * In edit mode, overlapping is allowed so users can freely reposition.
 */
function resolveOverlaps(
  panels: ResolvedPanel[],
  _containerWidth: number,
  isEditMode: boolean,
): ResolvedPanel[] {
  if (isEditMode || panels.length <= 1) return panels;

  const visible = panels.filter((p) => p.layout.visible);
  if (visible.length <= 1) return panels;

  // Group panels by their (x, y) origin to detect overlaps
  const positionGroups = new Map<string, ResolvedPanel[]>();
  for (const p of visible) {
    const key = `${p.layout.x},${p.layout.y}`;
    let group = positionGroups.get(key);
    if (!group) {
      group = [];
      positionGroups.set(key, group);
    }
    group.push(p);
  }

  // Check if any group has more than one panel (overlap detected)
  let hasOverlap = false;
  for (const group of positionGroups.values()) {
    if (group.length > 1) {
      hasOverlap = true;
      break;
    }
  }

  if (!hasOverlap) return panels;

  // Auto-stack: sort visible panels by definition order and assign
  // sequential y positions with gaps, preserving x and width
  const sortedVisible = [...visible].sort((a, b) => {
    // Maintain original array order for stable stacking
    const aIdx = panels.indexOf(a);
    const bIdx = panels.indexOf(b);
    return aIdx - bIdx;
  });

  let currentY = 0;
  const adjustedPositions = new Map<string, number>();

  for (const p of sortedVisible) {
    adjustedPositions.set(p.definition.id, currentY);
    currentY += p.layout.height + PANEL_GAP;
  }

  // Return new array with adjusted positions for visible panels
  return panels.map((p) => {
    if (!p.layout.visible) return p;
    const newY = adjustedPositions.get(p.definition.id);
    if (newY === undefined || newY === p.layout.y) return p;
    return {
      ...p,
      layout: { ...p.layout, y: newY },
    };
  });
}

function computeCanvasMinHeight(panels: ResolvedPanel[]): number {
  let maxBottom = 0;
  for (const p of panels) {
    if (!p.layout.visible) continue;
    const bottom = p.layout.y + p.layout.height;
    if (bottom > maxBottom) maxBottom = bottom;
  }
  return maxBottom + CANVAS_PADDING_BOTTOM;
}

export const CanvasLayoutRenderer = React.memo(function CanvasLayoutRenderer({
  resolvedPanels,
  // pageLayout reserved for future canvas-level config (snapGridSize, etc.)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  pageLayout: _pageLayout,
  isEditMode,
  containerWidth,
}: CanvasLayoutRendererProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  // Auto-stack overlapping panels when not in edit mode
  const adjustedPanels = useMemo(
    () => resolveOverlaps(resolvedPanels, containerWidth, isEditMode),
    [resolvedPanels, containerWidth, isEditMode],
  );

  const [fit, setFit] = useState<Record<string, number>>({});
  const handleFit = useCallback((id: string, height: number) => {
    setFit((prev) => (height > (prev[id] ?? 0) + 1 ? { ...prev, [id]: Math.ceil(height) } : prev));
  }, []);

  const fittedPanels = useMemo(
    () =>
      isEditMode
        ? adjustedPanels
        : applyContentFit(adjustedPanels, fit, (w) => {
            const r = resolveWidth(w, containerWidth);
            return typeof r === 'number' ? r : containerWidth;
          }),
    [adjustedPanels, fit, isEditMode, containerWidth],
  );

  const visiblePanels = fittedPanels.filter((p) => p.layout.visible);

  if (isMobile || containerWidth < MOBILE_BREAKPOINT) {
    const sortedPanels = [...visiblePanels].sort((a, b) => a.layout.y - b.layout.y);
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          position: 'relative',
          minHeight: 200,
          width: '100%',
        }}
      >
        {sortedPanels.map(({ definition, layout }) => (
          <Box key={definition.id} sx={{ width: '100%' }}>
            <PanelWrapper definition={definition} layout={layout} isEditMode={isEditMode} />
          </Box>
        ))}
      </Box>
    );
  }

  const minHeight = computeCanvasMinHeight(visiblePanels);

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        minHeight,
      }}
    >
      {visiblePanels.map(({ definition, layout }) => {
        const resolvedW = resolveWidth(layout.width, containerWidth);
        const zIndex = layout.zIndex ?? 0;

        const styleOverrides: React.CSSProperties = {};
        if (layout.bgColor) styleOverrides.backgroundColor = layout.bgColor;
        if (layout.borderColor) styleOverrides.borderColor = layout.borderColor;
        if (layout.borderRadius != null) styleOverrides.borderRadius = layout.borderRadius;
        if (layout.textColor) styleOverrides.color = layout.textColor;

        return (
          <FitSlot
            key={definition.id}
            id={definition.id}
            isEditMode={isEditMode}
            onFit={handleFit}
            sx={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: typeof resolvedW === 'number' ? resolvedW : resolvedW,
              height: layout.height,
              zIndex,
              transform: `translate3d(${layout.x}px, ${layout.y}px, 0)`,
              willChange: 'transform',
            }}
            style={styleOverrides}
          >
            <PanelWrapper definition={definition} layout={layout} isEditMode={isEditMode} />
          </FitSlot>
        );
      })}
    </Box>
  );
});