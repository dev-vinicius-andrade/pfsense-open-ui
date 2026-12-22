import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { getConfigLoadReport, type ConfigLoadReport } from '@/config/loader';
import type { IncludeFileStatus } from '@/config/includes';

const STATUS_COLOR: Record<IncludeFileStatus, 'success' | 'warning' | 'error' | 'default'> = {
  loaded: 'success',
  missing: 'warning',
  invalid: 'error',
  skipped: 'default',
};

/** Read-only list of the files config.toml included at startup; renders nothing without includes. */
export function IncludedFilesList({ report = getConfigLoadReport() }: { report?: ConfigLoadReport }) {
  if (report.files.length === 0) return null;
  return (
    <Box component="section" aria-labelledby="included-files-heading">
      <Typography id="included-files-heading" variant="subtitle2" gutterBottom>
        Included files
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Files pulled into config.toml with <code>include</code> when the page loaded.
      </Typography>
      <Paper variant="outlined" component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {report.files.map((file, i) => (
          <Stack
            key={`${file.path}-${i}`}
            component="li"
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'baseline', px: 2, py: 1, borderTop: i === 0 ? 0 : 1, borderColor: 'divider' }}
          >
            <Chip size="small" variant="outlined" color={STATUS_COLOR[file.status]} label={file.status} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontFamily: 'monospace', fontSize: 13, wordBreak: 'break-all' }}>{file.path}</Typography>
              {file.message && (
                <Typography variant="caption" color="text.secondary">
                  {file.message}
                </Typography>
              )}
            </Box>
          </Stack>
        ))}
      </Paper>
    </Box>
  );
}
