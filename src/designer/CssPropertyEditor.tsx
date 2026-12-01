/**
 * Structured CSS property editor alongside raw CSS textarea.
 * Provides bidirectional sync between structured inputs and raw CSS text.
 */

import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Divider,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { CssPropertyEditorProps } from './types';

interface ParsedCss {
  backgroundColor: string;
  color: string;
  fontSize: string;
  fontFamily: string;
  padding: string;
  margin: string;
  borderRadius: string;
  borderWidth: string;
  borderColor: string;
  borderStyle: string;
}

const DEFAULT_CSS_VALUES: ParsedCss = {
  backgroundColor: '',
  color: '',
  fontSize: '',
  fontFamily: '',
  padding: '',
  margin: '',
  borderRadius: '',
  borderWidth: '',
  borderColor: '',
  borderStyle: '',
};

/** Simple parser: extracts known properties from CSS text */
function parseCssProperties(css: string): ParsedCss {
  const result = { ...DEFAULT_CSS_VALUES };
  const props: (keyof ParsedCss)[] = [
    'backgroundColor', 'color', 'fontSize', 'fontFamily',
    'padding', 'margin', 'borderRadius', 'borderWidth', 'borderColor', 'borderStyle',
  ];

  for (const prop of props) {
    // Convert camelCase to kebab-case for regex
    const kebab = prop.replace(/([A-Z])/g, '-$1').toLowerCase();
    const regex = new RegExp(`${kebab}\\s*:\\s*([^;]+)`, 'i');
    const match = css.match(regex);
    if (match) {
      result[prop] = match[1].trim();
    }
  }
  return result;
}

/** Build CSS text from structured properties, merging with existing CSS */
function buildCssFromProperties(existing: string, parsed: ParsedCss): string {
  let css = existing;
  const props: (keyof ParsedCss)[] = [
    'backgroundColor', 'color', 'fontSize', 'fontFamily',
    'padding', 'margin', 'borderRadius', 'borderWidth', 'borderColor', 'borderStyle',
  ];

  for (const prop of props) {
    const kebab = prop.replace(/([A-Z])/g, '-$1').toLowerCase();
    const value = parsed[prop];
    const regex = new RegExp(`${kebab}\\s*:[^;]*;?`, 'gi');

    if (value) {
      if (regex.test(css)) {
        css = css.replace(regex, `${kebab}: ${value};`);
      } else {
        css = css.trimEnd() + `\n  ${kebab}: ${value};`;
      }
    } else {
      css = css.replace(regex, '');
    }
  }

  return css.replace(/\n\s*\n/g, '\n').trim();
}

export function CssPropertyEditor({ css, onChange }: CssPropertyEditorProps) {
  const [mode, setMode] = useState<'structured' | 'raw'>('structured');

  const parsed = useMemo(() => parseCssProperties(css), [css]);

  const handleStructuredChange = useCallback(
    (prop: keyof ParsedCss, value: string) => {
      const updated = { ...parsed, [prop]: value };
      onChange(buildCssFromProperties(css, updated));
    },
    [css, parsed, onChange],
  );

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle2">CSS Styles</Typography>
        <ToggleButtonGroup
          size="small"
          value={mode}
          exclusive
          onChange={(_, v) => v && setMode(v)}
        >
          <ToggleButton value="structured">Visual</ToggleButton>
          <ToggleButton value="raw">Raw CSS</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {mode === 'raw' ? (
        <TextField
          fullWidth
          multiline
          minRows={6}
          maxRows={16}
          value={css}
          onChange={(e) => onChange(e.target.value)}
          slotProps={{
            input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } },
          }}
        />
      ) : (
        <Stack spacing={1.5}>
          {/* Colors */}
          <Typography variant="caption" color="text.secondary">Colors</Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Background"
              type="color"
              value={parsed.backgroundColor || '#ffffff'}
              onChange={(e) => handleStructuredChange('backgroundColor', e.target.value)}
              sx={{ flex: 1 }}
              slotProps={{ htmlInput: { style: { padding: 4, height: 32 } } }}
            />
            <TextField
              size="small"
              label="Text Color"
              type="color"
              value={parsed.color || '#333333'}
              onChange={(e) => handleStructuredChange('color', e.target.value)}
              sx={{ flex: 1 }}
              slotProps={{ htmlInput: { style: { padding: 4, height: 32 } } }}
            />
          </Stack>

          <Divider />

          {/* Typography */}
          <Typography variant="caption" color="text.secondary">Typography</Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Font Size"
              placeholder="14px"
              value={parsed.fontSize}
              onChange={(e) => handleStructuredChange('fontSize', e.target.value)}
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              label="Font Family"
              placeholder="sans-serif"
              value={parsed.fontFamily}
              onChange={(e) => handleStructuredChange('fontFamily', e.target.value)}
              sx={{ flex: 1 }}
            />
          </Stack>

          <Divider />

          {/* Spacing */}
          <Typography variant="caption" color="text.secondary">Spacing</Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Padding"
              placeholder="16px"
              value={parsed.padding}
              onChange={(e) => handleStructuredChange('padding', e.target.value)}
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              label="Margin"
              placeholder="0"
              value={parsed.margin}
              onChange={(e) => handleStructuredChange('margin', e.target.value)}
              sx={{ flex: 1 }}
            />
          </Stack>

          <Divider />

          {/* Borders */}
          <Typography variant="caption" color="text.secondary">Borders</Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Radius"
              placeholder="8px"
              value={parsed.borderRadius}
              onChange={(e) => handleStructuredChange('borderRadius', e.target.value)}
              sx={{ flex: 1 }}
            />
            <TextField
              size="small"
              label="Width"
              placeholder="1px"
              value={parsed.borderWidth}
              onChange={(e) => handleStructuredChange('borderWidth', e.target.value)}
              sx={{ flex: 1 }}
            />
          </Stack>
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              label="Border Color"
              type="color"
              value={parsed.borderColor || '#cccccc'}
              onChange={(e) => handleStructuredChange('borderColor', e.target.value)}
              sx={{ flex: 1 }}
              slotProps={{ htmlInput: { style: { padding: 4, height: 32 } } }}
            />
            <TextField
              size="small"
              label="Style"
              placeholder="solid"
              value={parsed.borderStyle}
              onChange={(e) => handleStructuredChange('borderStyle', e.target.value)}
              sx={{ flex: 1 }}
            />
          </Stack>
        </Stack>
      )}
    </Box>
  );
}