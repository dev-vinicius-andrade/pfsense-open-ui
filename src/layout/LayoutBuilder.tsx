import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { resolvePanelX } from './resolveWidth';
import { Alert, Box, Button, useMediaQuery, useTheme } from '@mui/material';
import { useUiStore } from '@/stores/uiStore';
import { usePagePanels } from './usePagePanels';
import { savePageLayout, resetPageLayout } from './layoutStorage';
import { CanvasLayoutRenderer } from './CanvasLayoutRenderer';
import { CanvasEditWrapper } from './CanvasEditWrapper';
import { EditModeToolbar } from './EditModeToolbar';
import { AddPanelDrawer } from './AddPanelDrawer';
import { isLayoutOutdated } from './layoutDefaultsVersion';
import { currentDefaultsVersion } from './layoutDefaultsVersion';
import { inspectorReserve, preparePanelsForSave } from './editModeLayout';
import { useEditHistory } from './useEditHistory';
import { LayoutViewsMenu } from './LayoutViewsMenu';
import { addInstance, removeInstance } from './pagePanels';
import { PanelInstanceCommandsContext, type PanelInstanceCommands } from './panelInstanceCommands';
import type { PageLayout } from './types';

const LAYOUT_STORAGE_PREFIX = 'pfsense-layout-';
import type { ResolvedPanel } from './usePagePanels';

interface LayoutBuilderProps {
  pageId: string;
  children?: React.ReactNode; // Fallback content if no panels registered
}

export function LayoutBuilder({ pageId, children }: LayoutBuilderProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const layoutEditMode = useUiStore((state) => state.layoutEditMode);
  const setLayoutEditMode = useUiStore((state) => state.setLayoutEditMode);
  // Version counter forces usePagePanels to re-read from localStorage after saves
  const [layoutVersion, setLayoutVersion] = useState(0);
  const { resolvedPanels: storedPanels, pageLayout, panels } = usePagePanels(pageId, layoutVersion);
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // Panel selected in edit mode (its style editor is open). Cleared when leaving edit mode or the page.
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [selectionScope, setSelectionScope] = useState({ pageId, layoutEditMode });
  if (selectionScope.pageId !== pageId || selectionScope.layoutEditMode !== layoutEditMode) {
    setSelectionScope({ pageId, layoutEditMode });
    setSelectedPanelId(null);
    // The gallery never reopens by itself on the next edit session.
    if (!layoutEditMode) setAddDrawerOpen(false);
  }
  const hasSelection =
    selectedPanelId != null && storedPanels.some((p) => p.definition.id === selectedPanelId && p.layout.visible);
  // The docked style editor takes this much width on the right; the canvas shrinks instead of being covered.
  const reservedRight = inspectorReserve({ editMode: layoutEditMode, hasSelection, isMobile, containerWidth });
  const canvasWidth = containerWidth - reservedRight;

  // Resolve percent-placed default columns to pixels at the canvas width.
  const resolvedPanels = useMemo(
    () =>
      storedPanels.map((p) =>
        p.layout.xPct == null
          ? p
          : { ...p, layout: { ...p.layout, x: resolvePanelX(p.layout.x, p.layout.xPct, canvasWidth) } },
      ),
    [storedPanels, canvasWidth],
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

  const bumpLayoutVersion = useCallback(() => setLayoutVersion((v) => v + 1), []);
  // One editing session: saves still go to localStorage as you go; this adds undo/redo and Cancel.
  const history = useEditHistory({
    storageKey: `${LAYOUT_STORAGE_PREFIX}${pageId}`,
    active: layoutEditMode,
    onRestore: bumpLayoutVersion,
  });
  const recordHistory = history.record;

  /** Saves the layout. Panel edits coalesce into one undo step; toolbar commands pass `discrete`. */
  const saveLayout = useCallback(
    (updatedPanels: ResolvedPanel[], discrete: boolean) => {
      const newLayout: PageLayout = {
        ...pageLayout,
        panels: preparePanelsForSave(
          updatedPanels.map((p) => p.layout),
          storedPanels.map((p) => p.layout),
          canvasWidth,
        ),
        updatedAt: Date.now(),
      };
      savePageLayout(newLayout);
      recordHistory({ coalesce: !discrete });
      // Bump version so usePagePanels re-reads from localStorage on next render
      setLayoutVersion((v) => v + 1);
    },
    [pageLayout, storedPanels, canvasWidth, recordHistory],
  );

  const handleLayoutChange = useCallback(
    (updatedPanels: ResolvedPanel[]) => saveLayout(updatedPanels, false),
    [saveLayout],
  );
  const applyCommand = useCallback(
    (updatedPanels: ResolvedPanel[]) => saveLayout(updatedPanels, true),
    [saveLayout],
  );

  // Back to the default layout, in place: in edit mode it is one undo step.
  const handleReset = useCallback(() => {
    resetPageLayout(pageId, panels);
    recordHistory({ coalesce: false });
    setLayoutVersion((v) => v + 1);
  }, [pageId, panels, recordHistory]);

  const handleCancel = useCallback(() => {
    history.cancel();
    setLayoutEditMode(false);
  }, [history, setLayoutEditMode]);

  const handleFitWidth = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        x: 0,
        width: '100%' as const,
      },
    }));
    applyCommand(updated);
  }, [resolvedPanels, applyCommand]);

  const handleFitHeight = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        height: 320,
      },
    }));
    applyCommand(updated);
  }, [resolvedPanels, applyCommand]);

  const handleAlignLeft = useCallback(() => {
    const updated = resolvedPanels.map((rp) => ({
      ...rp,
      layout: {
        ...rp.layout,
        x: 0,
      },
    }));
    applyCommand(updated);
  }, [resolvedPanels, applyCommand]);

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
    applyCommand(updated);
  }, [resolvedPanels, applyCommand]);

  // Panel to bring into view once it has rendered after being added from the gallery.
  const pendingScrollRef = useRef<string | null>(null);

  const handleAddPanel = useCallback(
    (panelId: string) => {
      const updatedPanels = resolvedPanels.map((rp) =>
        rp.definition.id === panelId
          ? { ...rp, layout: { ...rp.layout, visible: true } }
          : rp,
      );
      applyCommand(updatedPanels);
      // The gallery stays open so several panels can be added; the new one is selected.
      setSelectedPanelId(panelId);
      pendingScrollRef.current = panelId;
    },
    [resolvedPanels, applyCommand],
  );

  // Panel instances (a second copy of a panel, a custom widget): each add/remove is one undo step.
  const handleAddInstance = useCallback(
    (ref: string, title?: string) => {
      const instance = addInstance(pageId, ref, title);
      if (!instance) return undefined;
      recordHistory({ coalesce: false });
      setLayoutVersion((v) => v + 1);
      // Same as adding a hidden panel: the new one is selected and scrolled into view.
      setSelectedPanelId(instance.id);
      pendingScrollRef.current = instance.id;
      return instance;
    },
    [pageId, recordHistory],
  );

  const handleRemoveInstance = useCallback(
    (instanceId: string) => {
      if (!removeInstance(pageId, instanceId)) return false;
      recordHistory({ coalesce: false });
      setLayoutVersion((v) => v + 1);
      setSelectedPanelId((selected) => (selected === instanceId ? null : selected));
      return true;
    },
    [pageId, recordHistory],
  );

  const openGallery = useCallback(() => {
    setLayoutEditMode(true);
    setAddDrawerOpen(true);
  }, [setLayoutEditMode]);

  const instanceCommands = useMemo<PanelInstanceCommands>(
    () => ({ addInstance: handleAddInstance, removeInstance: handleRemoveInstance, openGallery }),
    [handleAddInstance, handleRemoveInstance, openGallery],
  );

  useEffect(() => {
    const panelId = pendingScrollRef.current;
    if (panelId == null || !containerRef.current) return;
    const node = Array.from(containerRef.current.querySelectorAll<HTMLElement>('[data-layout-panel-id]')).find(
      (el) => el.dataset.layoutPanelId === panelId,
    );
    if (!node) return;
    pendingScrollRef.current = null;
    node.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [layoutVersion, selectedPanelId]);

  // If no panels registered for this page, render children normally.
  // Must stay below every hook: an earlier return changes the hook count between renders.
  // A saved layout wins over defaults, so offer the newer default instead of silently ignoring it.
  const hasSavedLayout = typeof localStorage !== 'undefined' && localStorage.getItem(`${LAYOUT_STORAGE_PREFIX}${pageId}`) !== null;
  const showNewDefault = hasSavedLayout && !layoutEditMode && isLayoutOutdated(pageId, pageLayout);

  const handleKeepMine = useCallback(() => {
    savePageLayout({ ...pageLayout, defaultsVersion: currentDefaultsVersion(pageId) });
    setLayoutVersion((v) => v + 1);
  }, [pageLayout, pageId]);

  // Switching, saving or deleting a view first ends the edit session (keeping its changes, as Done
  // does), so undo/redo/Cancel never write one view's layout over another's.
  const endEditSession = useCallback(() => setLayoutEditMode(false), [setLayoutEditMode]);

  const editControls = layoutEditMode && (
    <>
      <EditModeToolbar
        onUndo={history.undo}
        onRedo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onCancel={handleCancel}
        hasChanges={history.hasChanges}
        onReset={handleReset}
        onFitWidth={handleFitWidth}
        onFitHeight={handleFitHeight}
        onAlignLeft={handleAlignLeft}
        onAutoArrange={handleAutoArrange}
        onAddWidget={() => setAddDrawerOpen(true)}
        rightInset={reservedRight}
      />
      <AddPanelDrawer
        open={addDrawerOpen}
        onClose={() => setAddDrawerOpen(false)}
        panels={resolvedPanels}
        onAddPanel={handleAddPanel}
        pageId={pageId}
        instances={pageLayout.instances}
      />
    </>
  );

  // Edit controls sit at the same place in both trees below, so adding the first panel to an empty
  // page (or undoing back to empty) keeps the gallery open instead of remounting it.
  if (panels.length === 0) {
    // Fallback content (e.g. an empty custom page) can still place the first instance: in edit
    // mode the toolbar and the gallery are there too, so undo/redo keep working back to empty.
    return (
      <PanelInstanceCommandsContext.Provider value={instanceCommands}>
        {children}
        {editControls}
      </PanelInstanceCommandsContext.Provider>
    );
  }

  return (
    <PanelInstanceCommandsContext.Provider value={instanceCommands}>
      <Box ref={measuredRef} sx={{ position: 'relative', minHeight: '100%', width: '100%' }}>
        {/* Saved layouts for this page. Right padding keeps it clear of the docked style editor. */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            mb: 1,
            boxSizing: 'border-box',
            pr: `${reservedRight}px`,
            transition: reservedRight ? 'padding-right 200ms ease' : 'none',
          }}
        >
          <LayoutViewsMenu
            key={pageId}
            pageId={pageId}
            currentLayout={pageLayout}
            editMode={layoutEditMode}
            onBeforeActivate={endEditSession}
            onChanged={bumpLayoutVersion}
          />
        </Box>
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
        {/* Main content area. Right padding reserves room for the docked style editor. */}
        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            boxSizing: 'border-box',
            pr: `${reservedRight}px`,
            // Animate only the opening: when closing, panels already use the full width.
            transition: reservedRight ? 'padding-right 200ms ease' : 'none',
          }}
        >
          {layoutEditMode ? (
            <CanvasEditWrapper
              resolvedPanels={resolvedPanels}
              pageLayout={pageLayout}
              onLayoutChange={handleLayoutChange}
              containerWidth={canvasWidth}
              selectedPanelId={selectedPanelId}
              onSelectPanel={setSelectedPanelId}
            />
          ) : (
            <CanvasLayoutRenderer
              resolvedPanels={resolvedPanels}
              pageLayout={pageLayout}
              isEditMode={false}
              containerWidth={canvasWidth}
            />
          )}
        </Box>
      </Box>
      {editControls}
    </PanelInstanceCommandsContext.Provider>
  );
}