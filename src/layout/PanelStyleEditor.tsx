import React, { useCallback } from 'react';
import {
  Box,
  Typography,
  Slider,
  Button,
  IconButton,
  Divider,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import type { PanelLayout, PanelDefinition } from './types';

interface PanelStyleEditorProps {
  panelId: string;
  layout: PanelLayout;
  definition: PanelDefinition;
  onStyleChange: (panelId: string, updates: Partial<PanelLayout>) => void;
  onClose: () => void;
}

/** Marks for slider tracks — sparse enough to stay readable. */
const PADDING_MARKS = [
  { value: 0, label: '0' },
  { value: 16, label: '16' },
  { value: 32, label: '32' },
  { value: 64, label: '64' },
];

const FONT_SIZE_MARKS = [
  { value: 10, label: '10' },
  { value: 14, label: '14' },
  { value: 24, label: '24' },
  { value: 32, label: '32' },
];

const LETTER_SPACING_MARKS = [
  { value: -0.1, label: '-0.1' },
  { value: 0, label: '0' },
  { value: 0.5, label: '0.5' },
  { value: 1.0, label: '1.0' },
];

const SHADOW_MARKS = [
  { value: 0, label: '0' },
  { value: 8, label: '8' },
  { value: 16, label: '16' },
  { value: 24, label: '24' },
];

const OPACITY_MARKS = [
  { value: 0.1, label: '0.1' },
  { value: 0.5, label: '0.5' },
  { value: 1.0, label: '1.0' },
];

export const PanelStyleEditor = React.memo(function PanelStyleEditor({
  panelId,
  layout,
  definition,
  onStyleChange,
  onClose,
}: PanelStyleEditorProps) {
  const handlePaddingChange = useCallback(
    (_: Event, value: number | number[]) => {
      onStyleChange(panelId, { padding: value as number });
    },
    [panelId, onStyleChange],
  );

  const handleFontSizeChange = useCallback(
    (_: Event, value: number | number[]) => {
      onStyleChange(panelId, { fontSize: value as number });
    },
    [panelId, onStyleChange],
  );

  const handleLetterSpacingChange = useCallback(
    (_: Event, value: number | number[]) => {
      onStyleChange(panelId, { letterSpacing: value as number });
    },
    [panelId, onStyleChange],
  );

  const handleShadowDepthChange = useCallback(
    (_: Event, value: number | number[]) => {
      onStyleChange(panelId, { shadowDepth: value as number });
    },
    [panelId, onStyleChange],
  );

  const handleOpacityChange = useCallback(
    (_: Event, value: number | number[]) => {
      onStyleChange(panelId, { opacity: value as number });
    },
    [panelId, onStyleChange],
  );

  const handleResetDefaults = useCallback(() => {
    onStyleChange(panelId, {
      padding: undefined,
      fontSize: undefined,
      letterSpacing: undefined,
      shadowDepth: undefined,
      opacity: undefined,
    });
  }, [panelId, onStyleChange]);

  // Current effective values (layout override or definition default or hardcoded)
  const currentPadding = layout.padding ?? definition.defaultStyle?.padding ?? 16;
  const currentFontSize = layout.fontSize ?? definition.defaultStyle?.fontSize ?? 14;
  const currentLetterSpacing = layout.letterSpacing ?? definition.defaultStyle?.letterSpacing ?? 0;
  const currentShadowDepth = layout.shadowDepth ?? definition.defaultStyle?.shadowDepth ?? 2;
  const currentOpacity = layout.opacity ?? definition.defaultStyle?.opacity ?? 1.0;

  // Check if any overrides are active
  const hasOverrides =
    layout.padding !== undefined ||
    layout.fontSize !== undefined ||
    layout.letterSpacing !== undefined ||
    layout.shadowDepth !== undefined ||
    layout.opacity !== undefined;

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 0,
        right: -280,
        width: 264,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        boxShadow: 4,
        zIndex: 100,
        p: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        maxHeight: '80vh',
        overflowY: 'auto',
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Style Overrides
        </Typography>
        <IconButton size="small" onClick={onClose} aria-label="close style editor">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Divider />

      {/* Padding */}
      <Box>
        <Typography variant="caption" color="text.secondary">
          Padding ({currentPadding}px)
        </Typography>
        <Slider
          size="small"
          min={0}
          max={64}
          step={1}
          value={currentPadding}
          onChange={handlePaddingChange}
          marks={PADDING_MARKS}
          valueLabelDisplay="auto"
        />
      </Box>

      {/* Font Size */}
      <Box>
        <Typography variant="caption" color="text.secondary">
          Font Size ({currentFontSize}px)
        </Typography>
        <Slider
          size="small"
          min={10}
          max={32}
          step={1}
          value={currentFontSize}
          onChange={handleFontSizeChange}
          marks={FONT_SIZE_MARKS}
          valueLabelDisplay="auto"
        />
      </Box>

      {/* Letter Spacing */}
      <Box>
        <Typography variant="caption" color="text.secondary">
          Letter Spacing ({currentLetterSpacing}em)
        </Typography>
        <Slider
          size="small"
          min={-0.1}
          max={1.0}
          step={0.01}
          value={currentLetterSpacing}
          onChange={handleLetterSpacingChange}
          marks={LETTER_SPACING_MARKS}
          valueLabelDisplay="auto"
        />
      </Box>

      {/* Shadow Depth */}
      <Box>
        <Typography variant="caption" color="text.secondary">
          Shadow Depth ({currentShadowDepth})
        </Typography>
        <Slider
          size="small"
          min={0}
          max={24}
          step={1}
          value={currentShadowDepth}
          onChange={handleShadowDepthChange}
          marks={SHADOW_MARKS}
          valueLabelDisplay="auto"
        />
      </Box>

      {/* Opacity */}
      <Box>
        <Typography variant="caption" color="text.secondary">
          Opacity ({currentOpacity.toFixed(2)})
        </Typography>
        <Slider
          size="small"
          min={0.1}
          max={1.0}
          step={0.01}
          value={currentOpacity}
          onChange={handleOpacityChange}
          marks={OPACITY_MARKS}
          valueLabelDisplay="auto"
        />
      </Box>

      <Divider />

      {/* Reset button */}
      <Button
        size="small"
        variant="outlined"
        startIcon={<RestartAltIcon />}
        onClick={handleResetDefaults}
        disabled={!hasOverrides}
        fullWidth
      >
        Reset to Defaults
      </Button>
    </Box>
  );
});