import React, { useCallback } from 'react';
import {
  Box,
  Typography,
  Switch,
  Select,
  MenuItem,
  TextField,
  FormControlLabel,
  InputLabel,
  FormControl,
} from '@mui/material';
import type { ComponentConfigField } from './types';

interface ComponentConfigEditorProps {
  panelId: string;
  config: Record<string, unknown>;
  schema: ComponentConfigField[];
  onConfigChange: (panelId: string, updates: Record<string, unknown>) => void;
}

/** Group fields by their optional `section` property. */
function groupBySection(schema: ComponentConfigField[]): Map<string, ComponentConfigField[]> {
  const groups = new Map<string, ComponentConfigField[]>();
  for (const field of schema) {
    const section = field.section ?? '';
    let list = groups.get(section);
    if (!list) {
      list = [];
      groups.set(section, list);
    }
    list.push(field);
  }
  return groups;
}

export const ComponentConfigEditor = React.memo(function ComponentConfigEditor({
  panelId,
  config,
  schema,
  onConfigChange,
}: ComponentConfigEditorProps) {
  const handleChange = useCallback(
    (key: string, value: unknown) => {
      onConfigChange(panelId, { [key]: value });
    },
    [panelId, onConfigChange],
  );

  const grouped = groupBySection(schema);
  const sections = Array.from(grouped.entries());

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {sections.map(([sectionName, fields]) => (
        <Box key={sectionName}>
          {sectionName && (
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
              {sectionName}
            </Typography>
          )}
          {fields.map((field) => {
            const value = config[field.key] ?? field.defaultValue;

            switch (field.type) {
              case 'boolean':
                return (
                  <FormControlLabel
                    key={field.key}
                    control={
                      <Switch
                        size="small"
                        checked={Boolean(value)}
                        onChange={(e) => handleChange(field.key, e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">{field.label}</Typography>}
                    sx={{ ml: 0 }}
                  />
                );

              case 'select':
                return (
                  <FormControl key={field.key} size="small" fullWidth>
                    <InputLabel>{field.label}</InputLabel>
                    <Select
                      value={value as string | number}
                      label={field.label}
                      onChange={(e) => handleChange(field.key, e.target.value)}
                    >
                      {field.options?.map((opt) => (
                        <MenuItem key={String(opt.value)} value={opt.value as string | number}>
                          {opt.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                );

              case 'number':
                return (
                  <TextField
                    key={field.key}
                    size="small"
                    type="number"
                    label={field.label}
                    value={value as number}
                    onChange={(e) => {
                      const raw = parseFloat(e.target.value);
                      if (Number.isNaN(raw)) return;
                      handleChange(field.key, raw);
                    }}
                    slotProps={{
                      htmlInput: {
                        min: field.min,
                        max: field.max,
                        step: field.step ?? 1,
                      },
                    }}
                    fullWidth
                  />
                );

              case 'text':
                return (
                  <TextField
                    key={field.key}
                    size="small"
                    label={field.label}
                    value={value as string}
                    onChange={(e) => handleChange(field.key, e.target.value)}
                    fullWidth
                  />
                );

              default:
                return null;
            }
          })}
        </Box>
      ))}
    </Box>
  );
});