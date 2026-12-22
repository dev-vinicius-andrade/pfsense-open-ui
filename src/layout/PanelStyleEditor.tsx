import React, { useCallback, useState } from 'react';
import {
  Box,
  Typography,
  Slider,
  TextField,
  Button,
  IconButton,
  MenuItem,
  Select,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import type { PanelLayout, PanelDefinition } from './types';
import { usePanelInstanceCommands } from './panelInstanceCommands';
import { isInstanceId } from './panelInstances';
import { ComponentConfigEditor } from './ComponentConfigEditor';
import { resolveComponentConfig } from './resolveComponentConfig';
import type { CopySource } from './copyComponentConfig';
import { PANEL_INSPECTOR_WIDTH } from './editModeLayout';
import { touchTargetsSx } from './touchTargets';

interface PanelStyleEditorProps {
  panelId: string;
  layout: PanelLayout;
  definition: PanelDefinition;
  onStyleChange: (panelId: string, updates: Partial<PanelLayout>) => void;
  onComponentConfigChange?: (panelId: string, updates: Record<string, unknown>) => void;
  globalComponentDefaults?: Record<string, Record<string, unknown>>;
  /** Persist this instance's component overrides as the default for every instance of this panel. */
  onSaveAsGlobalDefault?: (values: Record<string, unknown>) => void;
  /** Remove the saved global default for this panel. */
  onClearGlobalDefault?: () => void;
  /** Other panels whose compatible component settings can be copied onto this one. */
  copySources?: CopySource[];
  onCopyFrom?: (source: CopySource) => void;
  onClose: () => void;
}

/** Reusable slider + numeric input row */
function StyleControl({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const handleSliderChange = useCallback(
    (_: Event, v: number | number[]) => onChange(v as number),
    [onChange],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = parseFloat(e.target.value);
      if (Number.isNaN(raw)) return;
      const clamped = Math.min(max, Math.max(min, raw));
      // Round to step precision
      const precision = step < 1 ? String(step).split('.')[1]?.length ?? 2 : 0;
      const rounded = Number(clamped.toFixed(precision));
      onChange(rounded);
    },
    [min, max, step, onChange],
  );

  return (
    <Box sx={{ mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
          {label}
        </Typography>
        <TextField
          size="small"
          type="number"
          value={value}
          onChange={handleInputChange}
          slotProps={{
            htmlInput: { min, max, step, style: { fontSize: 12, padding: '4px 8px', width: 64, textAlign: 'right' as const } },
          }}
          sx={{ '& .MuiOutlinedInput-root': { height: 28 } }}
        />
      </Box>
      <Slider
        size="small"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleSliderChange}
        valueLabelDisplay="auto"
        valueLabelFormat={(v) => `${v}${unit ?? ''}`}
      />
    </Box>
  );
}

export const PanelStyleEditor = React.memo(function PanelStyleEditor({
  panelId,
  layout,
  definition,
  onStyleChange,
  onComponentConfigChange,
  globalComponentDefaults,
  onSaveAsGlobalDefault,
  onClearGlobalDefault,
  copySources,
  onCopyFrom,
  onClose,
}: PanelStyleEditorProps) {
  const theme = useTheme();
  const instanceCommands = usePanelInstanceCommands();
  const [copyKey, setCopyKey] = useState('');
  const copySource = copySources?.find((s) => s.key === copyKey);
  const currentPadding = layout.padding ?? definition.defaultStyle?.padding ?? 16;
  const currentFontSize = layout.fontSize ?? definition.defaultStyle?.fontSize ?? 14;
  const currentLetterSpacing = layout.letterSpacing ?? definition.defaultStyle?.letterSpacing ?? 0;
  const currentShadowDepth = layout.shadowDepth ?? definition.defaultStyle?.shadowDepth ?? 2;
  const currentOpacity = layout.opacity ?? definition.defaultStyle?.opacity ?? 1.0;

  const hasOverrides =
    layout.padding !== undefined ||
    layout.fontSize !== undefined ||
    layout.letterSpacing !== undefined ||
    layout.shadowDepth !== undefined ||
    layout.opacity !== undefined;

  const handleResetDefaults = useCallback(() => {
    onStyleChange(panelId, {
      padding: undefined,
      fontSize: undefined,
      letterSpacing: undefined,
      shadowDepth: undefined,
      opacity: undefined,
    });
  }, [panelId, onStyleChange]);

  const makeHandler = useCallback(
    (field: keyof PanelLayout) => (value: number) => {
      onStyleChange(panelId, { [field]: value });
    },
    [panelId, onStyleChange],
  );

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 64,
        right: 0,
        bottom: 0,
        width: PANEL_INSPECTOR_WIDTH,
        bgcolor: 'background.paper',
        borderLeft: '1px solid',
        borderColor: 'divider',
        boxShadow: '-4px 0 12px rgba(0,0,0,0.08)',
        zIndex: 1200,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        ...touchTargetsSx(theme),
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          position: 'sticky',
          top: 0,
          bgcolor: 'background.paper',
          zIndex: 1,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Panel Styles
        </Typography>
        <IconButton size="small" onClick={onClose} aria-label="close style editor">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Spacing Section */}
      <Accordion defaultExpanded disableGutters elevation={0} sx={{ '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Spacing</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0, pb: 1 }}>
          <StyleControl
            label="Padding"
            value={currentPadding}
            min={0}
            max={64}
            step={1}
            unit="px"
            onChange={makeHandler('padding')}
          />
        </AccordionDetails>
      </Accordion>

      <Divider />

      {/* Typography Section */}
      <Accordion defaultExpanded disableGutters elevation={0} sx={{ '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Typography</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0, pb: 1 }}>
          <StyleControl
            label="Font Size"
            value={currentFontSize}
            min={10}
            max={32}
            step={1}
            unit="px"
            onChange={makeHandler('fontSize')}
          />
          <StyleControl
            label="Letter Spacing"
            value={currentLetterSpacing}
            min={-0.1}
            max={1.0}
            step={0.01}
            unit="em"
            onChange={makeHandler('letterSpacing')}
          />
        </AccordionDetails>
      </Accordion>

      <Divider />

      {/* Effects Section */}
      <Accordion defaultExpanded disableGutters elevation={0} sx={{ '&:before': { display: 'none' } }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Effects</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0, pb: 1 }}>
          <StyleControl
            label="Shadow Depth"
            value={currentShadowDepth}
            min={0}
            max={24}
            step={1}
            onChange={makeHandler('shadowDepth')}
          />
          <StyleControl
            label="Opacity"
            value={currentOpacity}
            min={0.1}
            max={1.0}
            step={0.01}
            onChange={makeHandler('opacity')}
          />
        </AccordionDetails>
      </Accordion>

      {definition.componentConfigSchema && definition.componentConfigSchema.length > 0 && (
        <>
          <Divider />

          {/* Component Config Section */}
          <Accordion defaultExpanded disableGutters elevation={0} sx={{ '&:before': { display: 'none' } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Component</Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0, pb: 1 }}>
              <ComponentConfigEditor
                panelId={panelId}
                config={resolveComponentConfig(panelId, layout, definition, { componentConfigs: globalComponentDefaults })}
                schema={definition.componentConfigSchema}
                onConfigChange={onComponentConfigChange ?? (() => {})}
              />
              {copySources && copySources.length > 0 && onCopyFrom && (
                <Box sx={{ display: 'flex', gap: 1, mt: 1.5, alignItems: 'center' }}>
                  <Select
                    size="small"
                    displayEmpty
                    value={copyKey}
                    onChange={(e) => setCopyKey(e.target.value)}
                    inputProps={{ 'aria-label': 'copy settings from panel' }}
                    sx={{ flex: 1, minWidth: 0, fontSize: 12 }}
                  >
                    <MenuItem value="" disabled>
                      Copy settings from…
                    </MenuItem>
                    {copySources.map((s) => (
                      <MenuItem key={s.key} value={s.key}>
                        {s.title} ({s.pageId})
                      </MenuItem>
                    ))}
                  </Select>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!copySource}
                    onClick={() => {
                      if (copySource) onCopyFrom(copySource);
                    }}
                  >
                    Copy
                  </Button>
                </Box>
              )}
              {(onSaveAsGlobalDefault || onClearGlobalDefault) && (
                <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                  {onSaveAsGlobalDefault && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!layout.componentConfig || Object.keys(layout.componentConfig).length === 0}
                      onClick={() =>
                        onSaveAsGlobalDefault({
                          ...(globalComponentDefaults?.[panelId] ?? {}),
                          ...(layout.componentConfig ?? {}),
                        })
                      }
                    >
                      Save as default
                    </Button>
                  )}
                  {onClearGlobalDefault && (
                    <Button
                      size="small"
                      color="inherit"
                      disabled={!globalComponentDefaults?.[panelId]}
                      onClick={onClearGlobalDefault}
                    >
                      Clear default
                    </Button>
                  )}
                </Box>
              )}
            </AccordionDetails>
          </Accordion>
        </>
      )}

      <Divider />

      {/* Reset button — sticky at bottom */}
      <Box sx={{ p: 2, mt: 'auto', position: 'sticky', bottom: 0, bgcolor: 'background.paper', borderTop: '1px solid', borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1 }}>
        {isInstanceId(panelId) && instanceCommands && (
          // One undo step, so no confirmation.
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<DeleteOutlineIcon />}
            onClick={() => instanceCommands.removeInstance(panelId)}
            fullWidth
          >
            Remove this copy
          </Button>
        )}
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
    </Box>
  );
});