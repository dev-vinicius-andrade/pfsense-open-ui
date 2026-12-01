/**
 * Autocomplete/select listing available data sources.
 * On selection, exposes sample response fields for binding.
 */

import { useMemo } from 'react';
import {
  Autocomplete,
  Box,
  Chip,
  TextField,
  Typography,
} from '@mui/material';
import type { DataSourcePickerProps } from './types';
import { getAvailableDataSources, extractFieldPaths } from './dataSourceRegistry';

export function DataSourcePicker({ selectedId, onSelect }: DataSourcePickerProps) {
  const dataSources = useMemo(() => getAvailableDataSources(), []);

  const selectedSource = useMemo(
    () => dataSources.find((ds) => ds.id === selectedId) ?? null,
    [dataSources, selectedId],
  );

  const fieldPaths = useMemo(() => {
    if (!selectedSource?.sampleResponse) return [];
    return extractFieldPaths(selectedSource.sampleResponse);
  }, [selectedSource]);

  return (
    <Box>
      <Typography variant="subtitle2" gutterBottom>Data Source</Typography>
      <Autocomplete
        options={dataSources}
        groupBy={(option) => option.category}
        getOptionLabel={(option) => option.label}
        value={selectedSource}
        onChange={(_, newValue) => {
          if (newValue) onSelect(newValue);
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder="Select a data source..."
            size="small"
          />
        )}
        renderOption={(props, option) => (
          <li {...props}>
            <Box>
              <Typography variant="body2">{option.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {option.description}
              </Typography>
            </Box>
          </li>
        )}
      />

      {selectedSource && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            Available fields from {selectedSource.label}:
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {fieldPaths.slice(0, 30).map((path) => (
              <Chip
                key={path}
                label={path}
                size="small"
                variant="outlined"
                sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }}
              />
            ))}
            {fieldPaths.length > 30 && (
              <Chip
                label={`+${fieldPaths.length - 30} more`}
                size="small"
                variant="outlined"
                color="default"
              />
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
}