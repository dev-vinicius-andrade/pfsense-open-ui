import { useMemo, useState } from 'react';
import { stringify } from 'smol-toml';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import { useConfigStore } from '@/stores/configStore';
import { isLayoutViewsStorageKey } from '@/layout/layoutViews';
import { IncludedFilesList } from './IncludedFilesList';

const LAYOUT_PREFIX = 'pfsense-layout-';

/** Page layouts saved in the browser, keyed by page id. */
function readStoredLayouts(): Record<string, unknown> {
  const layouts: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    // Saved views share the prefix but are not page layouts.
    if (!key?.startsWith(LAYOUT_PREFIX) || isLayoutViewsStorageKey(key)) continue;
    try {
      layouts[key.slice(LAYOUT_PREFIX.length)] = JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      // Skip corrupt entries rather than failing the whole export.
    }
  }
  return layouts;
}

/** TOML has no null/undefined: a JSON round-trip drops undefined, then nulls are removed. */
function toTomlSafe(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((v) => v !== null).map(toTomlSafe);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, toTomlSafe(v)]),
    );
  }
  return value;
}

export function TomlConfigTab() {
  const config = useConfigStore((s) => s.config);
  const [copied, setCopied] = useState(false);

  const { text, error } = useMemo(() => {
    try {
      const layouts = { ...(config.layouts ?? {}), ...readStoredLayouts() };
      const merged = JSON.parse(JSON.stringify({ ...config, layouts }));
      return { text: stringify(toTomlSafe(merged) as Record<string, unknown>), error: null };
    } catch (e) {
      return { text: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [config]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/toml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'config.toml';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ py: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography color="text.secondary">
        Your current settings and page layouts as config.toml. Place this file on your pfSense
        appliance to make the configuration permanent.
      </Typography>
      <IncludedFilesList />
      {error ? (
        <Alert severity="error">Could not generate TOML: {error}</Alert>
      ) : (
        <>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => void handleCopy()}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownload}>
              Download
            </Button>
          </Stack>
          <Paper
            variant="outlined"
            component="pre"
            aria-label="Generated config.toml"
            sx={{ m: 0, p: 2, maxHeight: 560, overflow: 'auto', fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre' }}
          >
            {text}
          </Paper>
        </>
      )}
    </Box>
  );
}
