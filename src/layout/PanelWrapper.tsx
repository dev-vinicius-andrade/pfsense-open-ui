import React, { Suspense, useState, useCallback, useRef, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Skeleton,
  IconButton,
  Tooltip,
  Menu,
  MenuItem,
  Divider,
  ListSubheader,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import AspectRatioIcon from '@mui/icons-material/AspectRatio';
import GridOnIcon from '@mui/icons-material/GridOn';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import HeightIcon from '@mui/icons-material/Height';
import AlignHorizontalLeftIcon from '@mui/icons-material/AlignHorizontalLeft';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import TableRowsIcon from '@mui/icons-material/TableRows';
import type { PanelDefinition, PanelLayout, PageLayout } from './types';
import { resolvePanelStyle } from './resolvePanelStyles';
import { useConfigStore } from '@/stores/configStore';
import { withGlobalComponentDefaults } from './globalComponentDefaults';
import { panelShapeStyle } from './panelShape';
import { usePanelInstanceCommands } from './panelInstanceCommands';
import { isInstanceId } from './panelInstances';
import { touchTargetsSx } from './touchTargets';

interface PanelWrapperProps {
  definition: PanelDefinition;
  layout: PanelLayout;
  isEditMode: boolean;
  /** Panel is selected in edit mode (its style editor is open). A change closes the settings menu. */
  selected?: boolean;
  /** Page-level canvas layout for snap grid size during resize */
  pageLayout?: PageLayout;
  /** Callback when per-panel layout changes (resize presets, lock, etc.) */
  onPanelLayoutChange?: (panelId: string, updates: Partial<PanelLayout>) => void;
  children?: React.ReactNode;
}

/** Preset size options shown in the per-panel menu (pixel-based) */
const SIZE_PRESETS = [
  { label: 'Small', width: 300, height: 240 },
  { label: 'Medium', width: 480, height: 320 },
  { label: 'Large', width: 720, height: 400 },
  { label: 'Full Width', width: '100%', height: 320 },
] as const;

type ResizeDirection = 'e' | 's' | 'se';

interface ResizeState {
  direction: ResizeDirection;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
}

/** Resolve a width value that may be a percentage string to a pixel number using a container reference. */
function resolvePixelWidth(width: number | string, containerWidth: number): number {
  if (typeof width === 'number') return width;
  if (typeof width === 'string' && width.endsWith('%')) {
    const pct = parseFloat(width);
    return Number.isFinite(pct) ? (pct / 100) * containerWidth : containerWidth;
  }
  return containerWidth;
}

/** Snap a pixel value to the nearest grid increment. */
function snapToGrid(value: number, gridSize: number): number {
  if (gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

/** Header buttons must not start a canvas drag or select the panel (which opens the style editor). */
function stopPointer(e: React.PointerEvent) {
  e.stopPropagation();
}

function PanelSkeletonFallback() {
  return (
    // Kept to one line: content-fit only ever grows a panel, so a tall placeholder
    // would lock small panels (e.g. Health) at the placeholder's height.
    <Box sx={{ p: 1, height: '100%' }}>
      <Skeleton variant="text" width="60%" />
    </Box>
  );
}

export const PanelWrapper = React.memo(function PanelWrapper({
  definition,
  layout,
  isEditMode,
  selected = false,
  pageLayout,
  onPanelLayoutChange,
}: PanelWrapperProps) {
  const globalDefaults = useConfigStore((s) => s.config.layout.componentConfigs);
  const panelShape = useConfigStore((s) => s.config.layout.panelShape);
  const instanceCommands = usePanelInstanceCommands();
  const isInstance = isInstanceId(definition.id);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [activeResize, setActiveResize] = useState<ResizeDirection | null>(null);
  const resizeStateRef = useRef<ResizeState | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close the settings menu whenever the selection (and so the style editor) changes,
  // so the menu never stays open on top of the editor.
  const [prevSelected, setPrevSelected] = useState(selected);
  if (prevSelected !== selected) {
    setPrevSelected(selected);
    setMenuAnchor(null);
  }

  const handleMenuOpen = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setMenuAnchor(e.currentTarget);
  }, []);

  const handleMenuClose = useCallback(() => {
    setMenuAnchor(null);
  }, []);

  const handlePresetClick = useCallback(
    (width: number | string, height: number) => {
      onPanelLayoutChange?.(definition.id, { width, height });
      handleMenuClose();
    },
    [definition.id, onPanelLayoutChange, handleMenuClose],
  );

  const handleToggleLock = useCallback(() => {
    const currentLocked = layout.runtimeLocked === true;
    onPanelLayoutChange?.(definition.id, {
      runtimeLocked: !currentLocked,
    });
    handleMenuClose();
  }, [definition.id, layout, onPanelLayoutChange, handleMenuClose]);

  const handleSnapToggle = useCallback(() => {
    const currentSnap = layout.snapToGrid !== false;
    onPanelLayoutChange?.(definition.id, {
      snapToGrid: !currentSnap,
    });
    handleMenuClose();
  }, [definition.id, layout, onPanelLayoutChange, handleMenuClose]);

  const handleFitWidth = useCallback(() => {
    onPanelLayoutChange?.(definition.id, { x: 0, width: '100%' });
    handleMenuClose();
  }, [definition.id, onPanelLayoutChange, handleMenuClose]);

  const handleFitHeight = useCallback(() => {
    onPanelLayoutChange?.(definition.id, { height: 400 });
    handleMenuClose();
  }, [definition.id, onPanelLayoutChange, handleMenuClose]);

  const handleAlignLeft = useCallback(() => {
    onPanelLayoutChange?.(definition.id, { x: 0 });
    handleMenuClose();
  }, [definition.id, onPanelLayoutChange, handleMenuClose]);

  // Custom resize mouse handlers — direct pixel math
  const handleResizeStart = useCallback(
    (direction: ResizeDirection) => (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (!onPanelLayoutChange) return;

      const isLocked = definition.locked === true || layout.runtimeLocked === true;
      if (isLocked) return;

      const containerWidth = wrapperRef.current?.clientWidth ?? 800;
      const currentWidthPx = resolvePixelWidth(layout.width, containerWidth);

      resizeStateRef.current = {
        direction,
        startX: e.clientX,
        startY: e.clientY,
        startWidth: currentWidthPx,
        startHeight: layout.height,
      };

      setActiveResize(direction);

      // Prevent text selection during drag
      document.body.style.userSelect = 'none';
      document.body.style.cursor =
        direction === 'e' ? 'ew-resize' : direction === 's' ? 'ns-resize' : 'se-resize';

      const snapEnabled = layout.snapToGrid !== false;
      const gridSize = snapEnabled ? (pageLayout?.snapGridSize ?? 16) : 1;

      const minW = definition.minWidth ?? layout.minWidth ?? 100;
      const minH = definition.minHeight ?? layout.minHeight ?? 60;
      const maxW = definition.maxWidth ?? layout.maxWidth ?? Infinity;
      const maxH = definition.maxHeight ?? layout.maxHeight ?? Infinity;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const state = resizeStateRef.current;
        if (!state) return;

        const deltaX = moveEvent.clientX - state.startX;
        const deltaY = moveEvent.clientY - state.startY;

        let newWidth = state.startWidth;
        let newHeight = state.startHeight;

        if (direction === 'e' || direction === 'se') {
          newWidth = state.startWidth + deltaX;
        }

        if (direction === 's' || direction === 'se') {
          newHeight = state.startHeight + deltaY;
        }

        // Apply snap-to-grid
        newWidth = snapToGrid(newWidth, gridSize);
        newHeight = snapToGrid(newHeight, gridSize);

        // Clamp to min/max constraints
        newWidth = Math.max(minW, Math.min(maxW, newWidth));
        newHeight = Math.max(minH, Math.min(maxH, newHeight));

        // Only emit when values actually changed
        const currentWidthPx = resolvePixelWidth(layout.width, containerWidth);
        if (newWidth !== currentWidthPx || newHeight !== layout.height) {
          onPanelLayoutChange(definition.id, { width: newWidth, height: newHeight });
        }
      };

      const handleMouseUp = () => {
        resizeStateRef.current = null;
        setActiveResize(null);
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [definition, layout, pageLayout, onPanelLayoutChange],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, []);

  if (!layout.visible) return null;

  const PanelComponent = definition.component;
  const panelLayout = withGlobalComponentDefaults(layout, definition, globalDefaults);
  const isDefLocked = definition.locked === true;
  const isRuntimeLocked = layout.runtimeLocked === true;
  const isLocked = isDefLocked || isRuntimeLocked;
  const snapEnabled = layout.snapToGrid !== false;
  const canResize = isEditMode && !isLocked;

  // Locked navigation panels render without Paper chrome in read-only mode for seamless integration.
  // In edit mode, they still get the full header so users can access layout settings (e.g. tab orientation).
  if (isDefLocked && !isEditMode) {
    return (
      <Box sx={{ height: '100%' }}>
        <Suspense fallback={<PanelSkeletonFallback />}>
          {/* @ts-expect-error layout is passed for panels that accept it (e.g. InterfaceTabsPanel reads tabOrientation) */}
          <PanelComponent panelId={definition.id} layout={panelLayout} />
        </Suspense>
      </Box>
    );
  }

  // Resolve style overrides from layout and definition defaults
  const effectiveBgColor = layout.bgColor ?? definition.defaultStyle?.bgColor;
  const effectiveBorderColor = layout.borderColor ?? definition.defaultStyle?.borderColor;
  const effectiveBorderRadius = layout.borderRadius ?? definition.defaultStyle?.borderRadius;
  const effectiveHeaderBgColor = layout.headerBgColor ?? definition.defaultStyle?.headerBgColor;
  const effectiveTextColor = layout.textColor ?? definition.defaultStyle?.textColor;

  // Resolve new WP-1 style fields with full fallback chain
  const resolvedStyle = resolvePanelStyle(layout, definition);

  const shape = panelShapeStyle(panelShape);

  return (
    <Box
      ref={wrapperRef}
      sx={{
        position: 'relative',
        height: '100%',
        width: '100%',
        // A clipped card has no outline on its cut edges: a thin glow follows the clipped shape instead.
        ...(shape.clipped ? { filter: (t) => `drop-shadow(0 0 1px ${t.palette.primary.main})` } : {}),
      }}
    >
      <Paper
        elevation={resolvedStyle.shadowDepth}
        sx={{
          height: '100%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          border: isEditMode ? '2px dashed' : '1px solid',
          borderColor:
            activeResize != null
              ? 'secondary.main'
              : effectiveBorderColor ?? (isEditMode ? 'primary.main' : 'divider'),
          borderRadius:
            shape.borderRadius ?? (effectiveBorderRadius != null ? `${effectiveBorderRadius}px` : 1),
          ...(shape.clipPath ? { clipPath: shape.clipPath } : {}),
          ...(shape.maskImage
            ? {
                maskImage: shape.maskImage,
                WebkitMaskImage: shape.maskImage,
                maskComposite: 'intersect',
                WebkitMaskComposite: 'source-in',
              }
            : {}),
          ...(shape.topInset ? { paddingTop: `${shape.topInset}px` } : {}),
          ...(shape.rightInset ? { paddingRight: `${shape.rightInset}px` } : {}),
          bgcolor: effectiveBgColor ?? undefined,
          opacity: resolvedStyle.opacity,
          transition: 'border-color 200ms ease, box-shadow 200ms ease, opacity 200ms ease',
          position: 'relative',
        }}
      >
        {/* Panel Header */}
        <Box
          sx={[
            {
              display: 'flex',
              alignItems: 'center',
              pl: `${12 + shape.headerInset}px`,
              pr: 1.5,
              minHeight: 36,
              flexShrink: 0,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: effectiveHeaderBgColor ?? undefined,
              gap: 1,
              cursor: isEditMode ? 'grab' : 'default',
              '&:active': isEditMode ? { cursor: 'grabbing' } : {},
            },
            // Edit-mode chrome (lock / settings / remove / hide): 40px squares at touch widths.
            touchTargetsSx,
          ]}
          className={isEditMode ? 'panel-drag-handle' : ''}
        >
          {isEditMode && <DragIndicatorIcon fontSize="small" color="action" />}
          <Typography
            variant="subtitle2"
            sx={{
              flexGrow: 1,
              fontWeight: 600,
              letterSpacing: '0.01em',
              color: effectiveTextColor ?? 'text.primary',
            }}
          >
            {definition.title}
          </Typography>

          {/* Per-panel controls in edit mode */}
          {isEditMode && (
            <>
              <Tooltip title={isLocked ? 'Unlock panel' : 'Lock panel'}>
                <IconButton
                  size="small"
                  onPointerDown={stopPointer}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isDefLocked) handleToggleLock();
                  }}
                  disabled={isDefLocked}
                  aria-label={isLocked ? 'unlock panel' : 'lock panel'}
                >
                  {isLocked ? (
                    <LockIcon fontSize="small" color={isDefLocked ? 'disabled' : 'action'} />
                  ) : (
                    <LockOpenIcon fontSize="small" color="action" />
                  )}
                </IconButton>
              </Tooltip>

              <Tooltip title="Panel settings">
                <IconButton
                  size="small"
                  onPointerDown={stopPointer}
                  onClick={handleMenuOpen}
                  aria-label="panel settings"
                  aria-controls={menuAnchor ? 'panel-settings-menu' : undefined}
                  aria-haspopup="true"
                >
                  <SettingsIcon fontSize="small" color="action" />
                </IconButton>
              </Tooltip>

              {isInstance && instanceCommands && (
                // Instances can be removed outright; no confirm, since it is one undo step.
                <Tooltip title="Remove this copy">
                  <IconButton
                    size="small"
                    onPointerDown={stopPointer}
                    onClick={(e) => {
                      e.stopPropagation();
                      instanceCommands.removeInstance(definition.id);
                    }}
                    aria-label="remove panel"
                  >
                    <DeleteOutlineIcon fontSize="small" color="action" />
                  </IconButton>
                </Tooltip>
              )}

              {!isLocked && (
                <Tooltip title="Hide panel">
                  <IconButton
                    size="small"
                    onPointerDown={stopPointer}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPanelLayoutChange?.(definition.id, { visible: false });
                    }}
                    aria-label="hide panel"
                  >
                    <VisibilityOffIcon fontSize="small" color="action" />
                  </IconButton>
                </Tooltip>
              )}

              <Menu
                id="panel-settings-menu"
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
                onClick={(e) => e.stopPropagation()}
                // React events bubble out of the portal: without this, pressing a menu item or the
                // backdrop would select the panel and open the style editor under the menu.
                onPointerDown={stopPointer}
                // Open towards the left, away from the docked style editor on the right.
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                // Above the floating edit toolbar (tooltip + 1), which would otherwise cover the lower items.
                sx={{ zIndex: (t) => t.zIndex.tooltip + 2 }}
                slotProps={{ paper: { sx: { minWidth: 180 } } }}
              >
                <MenuItem disabled>
                  <Typography variant="caption" color="text.secondary">
                    Size Presets
                  </Typography>
                </MenuItem>
                {SIZE_PRESETS.map((preset) => (
                  <MenuItem
                    key={preset.label}
                    onClick={() => handlePresetClick(preset.width, preset.height)}
                    disabled={isLocked}
                  >
                    <AspectRatioIcon fontSize="small" sx={{ mr: 1 }} />
                    {preset.label} ({String(preset.width)}x{preset.height})
                  </MenuItem>
                ))}
                <Divider />
                <MenuItem onClick={handleSnapToggle} disabled={isLocked}>
                  <GridOnIcon
                    fontSize="small"
                    sx={{ mr: 1, color: snapEnabled ? 'primary.main' : 'action.disabled' }}
                  />
                  Snap to Grid: {snapEnabled ? 'On' : 'Off'}
                </MenuItem>
                {!isDefLocked && (
                  <MenuItem onClick={handleToggleLock}>
                    {isRuntimeLocked ? (
                      <>
                        <LockOpenIcon fontSize="small" sx={{ mr: 1 }} />
                        Unlock Panel
                      </>
                    ) : (
                      <>
                        <LockIcon fontSize="small" sx={{ mr: 1 }} />
                        Lock Panel
                      </>
                    )}
                  </MenuItem>
                )}
                <Divider />
                <ListSubheader>Layout</ListSubheader>
                <MenuItem onClick={handleFitWidth} disabled={isRuntimeLocked} aria-label="fit panel width to container">
                  <ListItemIcon>
                    <FitScreenIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Fit Width" />
                </MenuItem>
                <MenuItem onClick={handleFitHeight} disabled={isRuntimeLocked} aria-label="fit panel height to standard size">
                  <ListItemIcon>
                    <HeightIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Fit Height" />
                </MenuItem>
                <MenuItem onClick={handleAlignLeft} disabled={isRuntimeLocked} aria-label="align panel to left edge">
                  <ListItemIcon>
                    <AlignHorizontalLeftIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Align Left" />
                </MenuItem>
                <Divider />
                <ListSubheader>Tab Orientation</ListSubheader>
                <MenuItem
                  key="tab-orientation-horizontal"
                  data-testid="tab-orientation-horizontal"
                  selected={!layout.tabOrientation || layout.tabOrientation === 'top' || layout.tabOrientation === 'bottom'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPanelLayoutChange?.(definition.id, { tabOrientation: 'top' });
                    handleMenuClose();
                  }}
                  disabled={isRuntimeLocked}
                >
                  <ListItemIcon>
                    <TableRowsIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Horizontal" />
                </MenuItem>
                <MenuItem
                  key="tab-orientation-vertical"
                  data-testid="tab-orientation-vertical"
                  selected={layout.tabOrientation === 'left' || layout.tabOrientation === 'right'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPanelLayoutChange?.(definition.id, { tabOrientation: 'left' });
                    handleMenuClose();
                  }}
                  disabled={isRuntimeLocked}
                >
                  <ListItemIcon>
                    <ViewColumnIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Vertical" />
                </MenuItem>
              </Menu>
            </>
          )}
        </Box>

        {/* Panel Content */}
        <Box
          data-panel-content
          sx={{
            flexGrow: 1,
            overflow: 'auto',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            p: `${resolvedStyle.padding}px`,
            fontSize: `${resolvedStyle.fontSize}px`,
            letterSpacing: `${resolvedStyle.letterSpacing}em`,
          }}
        >
          {/* Edit mode overlay to disable interactions while dragging */}
          {isEditMode && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                bgcolor: 'transparent',
              }}
            />
          )}
          <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Suspense fallback={<PanelSkeletonFallback />}>
              {/* @ts-expect-error layout is passed for panels that accept it to read componentConfig */}
              <PanelComponent panelId={definition.id} layout={panelLayout} />
            </Suspense>
          </Box>
        </Box>
      </Paper>

      {/* Custom resize zones — positioned outside the Paper to avoid overflow clipping */}
      {canResize && (
        <>
          {/* East edge resize zone */}
          <Box
            onMouseDown={handleResizeStart('e')}
            sx={{
              position: 'absolute',
              top: 0,
              right: -4,
              width: 8,
              height: '100%',
              cursor: 'ew-resize',
              zIndex: 10,
              bgcolor: activeResize === 'e' ? 'rgba(0, 188, 160, 0.3)' : 'transparent',
              '&:hover': {
                bgcolor: 'rgba(0, 188, 160, 0.15)',
              },
            }}
          />

          {/* South edge resize zone */}
          <Box
            onMouseDown={handleResizeStart('s')}
            sx={{
              position: 'absolute',
              bottom: -4,
              left: 0,
              width: '100%',
              height: 8,
              cursor: 'ns-resize',
              zIndex: 10,
              bgcolor: activeResize === 's' ? 'rgba(0, 188, 160, 0.3)' : 'transparent',
              '&:hover': {
                bgcolor: 'rgba(0, 188, 160, 0.15)',
              },
            }}
          />

          {/* Southeast corner resize zone */}
          <Box
            onMouseDown={handleResizeStart('se')}
            sx={{
              position: 'absolute',
              bottom: -4,
              right: -4,
              width: 20,
              height: 20,
              cursor: 'se-resize',
              zIndex: 11,
              bgcolor: activeResize === 'se' ? 'rgba(0, 188, 160, 0.4)' : 'transparent',
              borderRadius: '0 0 4px 0',
              '&:hover': {
                bgcolor: 'rgba(0, 188, 160, 0.2)',
              },
              // Visual grip indicator
              '&::after': {
                content: '""',
                position: 'absolute',
                right: 4,
                bottom: 4,
                width: 8,
                height: 8,
                borderRight: '2px solid rgba(0, 188, 160, 0.6)',
                borderBottom: '2px solid rgba(0, 188, 160, 0.6)',
                pointerEvents: 'none',
              },
            }}
          />
        </>
      )}
    </Box>
  );
});