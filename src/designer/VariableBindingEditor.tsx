/**
 * Table/list UI mapping template variables to JSON paths.
 * Supports add/remove/edit bindings with autocomplete for field paths.
 */

import { useCallback } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { VariableBindingEditorProps, VariableBinding } from './types';
import { extractFieldPaths, getDataSourceById } from './dataSourceRegistry';

export function VariableBindingEditor({
  bindings,
  dataSources,
  onChange,
}: VariableBindingEditorProps) {
  const handleAdd = useCallback(() => {
    onChange([
      ...bindings,
      { variableName: '', jsonPath: '', dataSourceId: '' },
    ]);
  }, [bindings, onChange]);

  const handleRemove = useCallback(
    (index: number) => {
      onChange(bindings.filter((_, i) => i !== index));
    },
    [bindings, onChange],
  );

  const handleUpdate = useCallback(
    (index: number, updates: Partial<VariableBinding>) => {
      const next = [...bindings];
      next[index] = { ...next[index], ...updates };
      onChange(next);
    },
    [bindings, onChange],
  );

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle2">Variable Bindings</Typography>
        <Button size="small" startIcon={<AddIcon />} onClick={handleAdd}>
          Add Binding
        </Button>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
        Map template variables (e.g., {'{{cpuUsage}}'}) to data source fields.
      </Typography>

      <Stack spacing={1.5}>
        {bindings.map((binding, index) => {
          const ds = getDataSourceById(binding.dataSourceId);
          const dsFields = ds?.sampleResponse ? extractFieldPaths(ds.sampleResponse) : [];

          return (
            <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <TextField
                size="small"
                label="Variable"
                placeholder="cpuUsage"
                value={binding.variableName}
                onChange={(e) => handleUpdate(index, { variableName: e.target.value })}
                sx={{ width: 120 }}
                slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
              />
              <Autocomplete
                size="small"
                options={dataSources}
                getOptionLabel={(opt) => opt.label}
                value={dataSources.find((ds) => ds.id === binding.dataSourceId) ?? null}
                onChange={(_, newValue) =>
                  handleUpdate(index, { dataSourceId: newValue?.id ?? '', jsonPath: '' })
                }
                renderInput={(params) => (
                  <TextField {...params} placeholder="Source" size="small" />
                )}
                sx={{ width: 160 }}
              />
              <Autocomplete
                size="small"
                freeSolo
                options={dsFields}
                value={binding.jsonPath}
                onChange={(_, newValue) =>
                  handleUpdate(index, { jsonPath: typeof newValue === 'string' ? newValue : newValue ?? '' })
                }
                onInputChange={(_, newValue) => {
                  if (newValue !== binding.jsonPath) {
                    handleUpdate(index, { jsonPath: newValue });
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="$.field.path"
                    size="small"
                    slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
                  />
                )}
                sx={{ flex: 1 }}
              />
              <IconButton
                size="small"
                onClick={() => handleRemove(index)}
                aria-label="Remove binding"
                color="error"
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Stack>
          );
        })}

        {bindings.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
            No bindings configured. Add a binding to connect template variables to data.
          </Typography>
        )}
      </Stack>
    </Box>
  );
}