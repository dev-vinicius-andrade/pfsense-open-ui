import React, { useState, useCallback, useRef, useMemo } from 'react';
import { resolvePanelX } from './resolveWidth';
import { Alert, Box, Button, Fab, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useUiStore } from '@/stores/uiStore';
import { usePagePanels } from './usePagePanels';
import { savePageLayout, resetPageLayout } from './layoutStorage';
import { CanvasLayoutRenderer } from './CanvasLayoutRenderer';
import { CanvasEditWrapper } from './CanvasEditWrapper';
import { EditModeToolbar } from './EditModeToolbar';
import { AddPanelDrawer } from './AddPanelDrawer';
import { isLayoutOutdated } from './layoutDefaultsVersion';
import { currentDefaultsVersion } from './layoutDefaultsVersion';
import type { PageLayout } from './types';
import type { ResolvedPanel } from './usePagePanels';

interface LayoutBuilderProps {
  pageId: string;
  children?: React.ReactNode; // Fallback content if no panels registered
}

export function LayoutBuilder({ pageId, children }: LayoutBuilderProps) {
  const layoutEditMode = useUiStore((state) => state.layoutEditMode);
  // Version counter forces usePagePanels to re-read from localStorage after saves
  const [layoutVersion, setLayoutVersion] = useState(0);
  const { resolvedPanels: storedPanels, pageLayout, panels } = usePagePanels(pageId, layoutVersion);
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  // Resolve percent-placed default columns to pixels at the measured canvas width.
  const resolvedPanels = useMemo(
    () =>
      storedPanels.map((p) =>
        p.layout.xPct == null
          ? p
          : { ...p, layout: { ...p.layout, x: resolvePanelX(p.layout.x, p.layout.xPct, containerWidth) } },
      ),
    [storedPanels, containerWidth],
  );

  // Measure container width for responsive canvas rendering
  const measuredRef = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      containerRef.current = node;
      setContainerWidth(node.clientWidth);

      // Observe resize events to keep width in sync
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerWidth(entry.contentRect.width);
        }
      });
      observer.observe(node);

      // Store cleanup on the node itself
      (node as unknown as Record<string, () => void>).__resizeCleanup = () => observer.disconnect();
    } else if (containerRef.current) {
      const cleanup = (containerRef.current as unknown as Record<string, () => void>).__resizeCleanup;
      cleanup?.();
      containerRef.current = null;
    }
  }, []);

  const handleLayoutChange = useCallback(
    (updatedPanels: ResolvedPanel[]) => {
      const newLayout: PageLayout = {
        ...pageLayout,
        panels: updatedPanels.map((p) => ({ ...p.layout, xPct: undefined })),
        updatedAt: Date.now(),
      };
      savePageLayout(newLayout);
      // Bump version so usePagePanels re-reads from localStorage on next render
      setLayoutVersion((v) => v + 1);
    },
    [pageLayout],
  );

  const handleReset = useCallback(() => {
    resetPageLayout(pageId, panels);
    window.location.reload();
  }, [pageId, panels]);

  const handleFitWidth = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        x: 0,
        width: '100%' as const,
      },
    }));
    handleLayoutChange(updated);
  }, [resolvedPanels, handleLayoutChange]);

  const handleFitHeight = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        height: 320,
      },
    }));
    handleLayoutChange(updated);
  }, [resolvedPanels, handleLayoutChange]);

  const handleAlignLeft = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        x: 0,
      },
    }));
    handleLayoutChange(updated);
  }, [resolvedPanels, handleLayoutChange]);

  const handleAutoArrange = useCallback(() => {
    const GAP = 16;
    const visiblePanels = resolvedPanels.filter((p) => p.layout.visible);
    const sorted = [...visiblePanels].sort((a, b) => {
      if (a.layout.y !== b.layout.y) return a.layout.y - b.layout.y;
      return a.layout.x - b.layout.x;
    });

    // Vertical stacking with gap between panels
    let currentY = 0;
    const arrangedVisible = sorted.map((rp) => {
      const item = {
        ...rp,
        layout: {
          ...rp.layout,
          x: 0,
          y: currentY,
          width: '100%' as const,
        },
      };
      currentY += rp.layout.height + GAP;
      return item;
    });

    // Preserve hidden panels unchanged
    const hiddenPanels = resolvedPanels.filter((p) => !p.layout.visible);
    const updated = [...arrangedVisible, ...hiddenPanels];
    handleLayoutChange(updated);
  }, [resolvedPanels, handleLayoutChange]);

  const handleAddPanel = useCallback(
    (panelId: string) => {
      const updatedPanels = resolvedPanels.map((rp) =>
        rp.definition.id === panelId
          ? { ...rp, layout: { ...rp.layout, visible: true } }
          : rp,
      );
      handleLayoutChange(updatedPanels);
      setAddDrawerOpen(false);
    },
    [resolvedPanels, handleLayoutChange],
  );

  // If no panels registered for this page, render children normally.
  // Must stay below every hook: an earlier return changes the hook count between renders.
  // A saved layout wins over defaults, so offer the newer default instead of silently ignoring it.
  const hasSavedLayout = typeof localStorage !== 'undefined' && localStorage.getItem(`pfsense-layout-${pageId}`) !== null;
  const showNewDefault = hasSavedLayout && !layoutEditMode && isLayoutOutdated(pageId, pageLayout);

  const handleKeepMine = useCallback(() => {
    savePageLayout({ ...pageLayout, defaultsVersion: currentDefaultsVersion(pageId) });
    setLayoutVersion((v) => v + 1);
  }, [pageLayout, pageId]);

  if (panels.length === 0) {
    return <>{children}</>;
  }

  const hiddenPanels = resolvedPanels.filter((p) => !p.layout.visible);

  return (
    <Box ref={measuredRef} sx={{ position: 'relative', minHeight: '100%', width: '100%' }}>
      {showNewDefault && (
        <Alert
          severity="info"
          sx={{ mb: 1 }}
          action={
            <>
              <Button size="small" color="inherit" onClick={handleReset}>Use new layout</Button>
              <Button size="small" color="inherit" onClick={handleKeepMine}>Keep mine</Button>
            </>
          }
        >
          A new default layout is available for this page. Your saved layout is unchanged until you choose.
        </Alert>
      )}
      {/* Main content area */}
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%' }}>
        {layoutEditMode ? (
          <CanvasEditWrapper
            resolvedPanels={resolvedPanels}
            pageLayout={pageLayout}
            onLayoutChange={handleLayoutChange}
            containerWidth={containerWidth}
          />
        ) : (
          <CanvasLayoutRenderer
            resolvedPanels={resolvedPanels}
            pageLayout={pageLayout}
            isEditMode={false}
            containerWidth={containerWidth}
          />
        )}
      </Box>

      {/* Edit mode controls */}
      {layoutEditMode && (
        <>
          <EditModeToolbar
            onReset={handleReset}
            onFitWidth={handleFitWidth}
            onFitHeight={handleFitHeight}
            onAlignLeft={handleAlignLeft}
            onAutoArrange={handleAutoArrange}
          />
          {hiddenPanels.length > 0 && (
            <Tooltip title="Add hidden panel">
              <Fab
                size="small"
                color="primary"
                onClick={() => setAddDrawerOpen(true)}
                aria-label="add hidden panel"
                sx={{
                  position: 'fixed',
                  bottom: 80,
                  right: 24,
                  zIndex: (t) => t.zIndex.tooltip + 2,
                }}
              >
                <AddIcon />
              </Fab>
            </Tooltip>
          )}
          <AddPanelDrawer
            open={addDrawerOpen}
            onClose={() => setAddDrawerOpen(false)}
            hiddenPanels={hiddenPanels}
            onAddPanel={handleAddPanel}
          />
        </>
      )}
    </Box>
  );
}