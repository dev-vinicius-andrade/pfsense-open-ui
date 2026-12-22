import { useState, useCallback, useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  List,
  ListItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { PAGE_REGISTRY } from '@/components/layout/pageRegistry';
import { useConfigStore } from '@/stores/configStore';
import { exportPack } from '@/packs/packExport';
import { parsePack, applyPack } from '@/packs/packImport';
import type { StarterPack } from '@/packs/starters/types';
import type { CustomScene } from '@/config/schema';

/** Scene names of a pack; one whose picture comes from another site says which, since opening it contacts that site. */
function describeScenes(scenes: CustomScene[]): string {
  return scenes
    .map((scene) => {
      const src = scene.layers.find((l) => l.type === 'image')?.src;
      const host = src?.match(/^https?:\/\/([^/]+)/)?.[1];
      return host ? `${scene.name} (loads a picture from ${host})` : scene.name;
    })
    .join(', ');
}

export function PacksTab() {
  const config = useConfigStore((s) => s.config);
  const customPages = useMemo(() => config.customPages ?? [], [config.customPages]);

  // Export state
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [includeTheme, setIncludeTheme] = useState(false);
  const [includeShapes, setIncludeShapes] = useState(false);
  const [includeScenes, setIncludeScenes] = useState(false);
  const [exportedText, setExportedText] = useState('');
  const [copied, setCopied] = useState(false);

  // Import state
  const [importText, setImportText] = useState('');
  const [parsedPack, setParsedPack] = useState<StarterPack | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<'merge' | 'replace'>('merge');

  const allPageIds = useMemo(() => {
    const ids = PAGE_REGISTRY.map((p) => p.id);
    for (const cp of customPages) {
      ids.push(`custom:${cp.id}`);
    }
    return ids;
  }, [customPages]);

  const handleTogglePage = useCallback(
    (pageId: string) => {
      setSelectedPageIds((prev) =>
        prev.includes(pageId) ? prev.filter((id) => id !== pageId) : [...prev, pageId],
      );
    },
    [],
  );

  const handleSelectAll = useCallback(() => {
    if (selectedPageIds.length === allPageIds.length) {
      setSelectedPageIds([]);
    } else {
      setSelectedPageIds([...allPageIds]);
    }
  }, [selectedPageIds, allPageIds]);

  const scenes = config.scenes ?? [];
  const sceneIds = includeScenes ? scenes.map((s) => s.id) : [];
  const nothingToExport = selectedPageIds.length === 0 && !includeShapes && sceneIds.length === 0;

  const handleExport = () => {
    if (nothingToExport) return;
    try {
      const text = exportPack({ pageIds: selectedPageIds, includeTheme, includeShapes, sceneIds });
      setExportedText(text);
    } catch (e) {
      setExportedText(`# Export failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleCopy = useCallback(async () => {
    if (!exportedText) return;
    await navigator.clipboard.writeText(exportedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [exportedText]);

  const handleDownload = useCallback(() => {
    if (!exportedText) return;
    const url = URL.createObjectURL(new Blob([exportedText], { type: 'application/toml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'layout-pack.toml';
    a.click();
    URL.revokeObjectURL(url);
  }, [exportedText]);

  const handleImportTextChange = useCallback((text: string) => {
    setImportText(text);
    setParsedPack(null);
    setParseError(null);
  }, []);

  const handleParseImport = useCallback(() => {
    if (!importText.trim()) {
      setParseError('Paste or upload a pack first');
      return;
    }
    const result = parsePack(importText);
    if (result.ok && result.pack) {
      setParsedPack(result.pack);
      setParseError(null);
    } else {
      setParsedPack(null);
      setParseError(result.error ?? 'Unknown error');
    }
  }, [importText]);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        handleImportTextChange(text);
      };
      reader.readAsText(file);
    },
    [handleImportTextChange],
  );

  const handleApply = useCallback(
    (mode: 'merge' | 'replace') => {
      if (!parsedPack) return;
      setPendingMode(mode);
      setConfirmDialogOpen(true);
    },
    [parsedPack],
  );

  const confirmApply = useCallback(() => {
    if (!parsedPack) return;
    applyPack(parsedPack, pendingMode);
    setConfirmDialogOpen(false);
    setParsedPack(null);
    setImportText('');
  }, [parsedPack, pendingMode]);

  const packPreview = parsedPack
    ? {
        pages: Object.keys(parsedPack.layouts),
        customPages: parsedPack.customPages?.map((p) => p.title) ?? [],
        shapes: parsedPack.customShapes?.map((s) => s.name) ?? [],
        scenes: describeScenes(parsedPack.scenes ?? []),
        hasTheme: !!parsedPack.theme,
        name: parsedPack.pack.name,
        author: parsedPack.pack.author,
        description: parsedPack.pack.description,
      }
    : null;

  return (
    <Box sx={{ py: 3 }}>
      {/* Export Section */}
      <Typography variant="h6" gutterBottom>
        Export Layout Pack
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Select pages to include in your layout pack. The pack contains panel positions, sizes, and
        style overrides for each selected page.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2, mb: 2, maxHeight: 300, overflowY: 'auto' }}>
        <List dense disablePadding>
          <ListItem disablePadding>
            <FormControlLabel
              control={
                <Checkbox
                  checked={selectedPageIds.length > 0 && selectedPageIds.length === allPageIds.length}
                  indeterminate={selectedPageIds.length > 0 && selectedPageIds.length < allPageIds.length}
                  onChange={handleSelectAll}
                  size="small"
                />
              }
              label={<Typography variant="subtitle2">Select All</Typography>}
            />
          </ListItem>
          <Divider sx={{ my: 1 }} />
          {PAGE_REGISTRY.map((page) => (
            <ListItem key={page.id} disablePadding>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selectedPageIds.includes(page.id)}
                    onChange={() => handleTogglePage(page.id)}
                    size="small"
                  />
                }
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <span>{page.label}</span>
                    {!page.isTopLevel && (
                      <Chip label="Sub-page" size="small" variant="outlined" sx={{ height: 18, fontSize: '0.65rem' }} />
                    )}
                  </Box>
                }
              />
            </ListItem>
          ))}
          {customPages.map((cp) => (
            <ListItem key={`custom:${cp.id}`} disablePadding>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selectedPageIds.includes(`custom:${cp.id}`)}
                    onChange={() => handleTogglePage(`custom:${cp.id}`)}
                    size="small"
                  />
                }
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <span>{cp.title}</span>
                    <Chip label="Custom" size="small" color="primary" variant="outlined" sx={{ height: 18, fontSize: '0.65rem' }} />
                  </Box>
                }
              />
            </ListItem>
          ))}
        </List>
      </Paper>

      <FormControlLabel
        control={<Switch checked={includeTheme} onChange={(e) => setIncludeTheme(e.target.checked)} size="small" />}
        label="Include current theme"
        sx={{ mb: 2 }}
      />
      <FormControlLabel
        control={<Switch checked={includeShapes} onChange={(e) => setIncludeShapes(e.target.checked)} size="small" />}
        label="Include panel shape and your own shapes"
        sx={{ mb: 2 }}
      />
      {scenes.length > 0 && (
        <FormControlLabel
          control={<Switch checked={includeScenes} onChange={(e) => setIncludeScenes(e.target.checked)} size="small" />}
          label={`Include my scenes (${scenes.length})`}
          sx={{ mb: 2 }}
        />
      )}

      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button
          variant="contained"
          onClick={handleExport}
          disabled={nothingToExport}
        >
          Generate Pack
        </Button>
      </Stack>

      {exportedText && (
        <Box sx={{ mb: 4 }}>
          <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
            <Button variant="outlined" size="small" startIcon={<ContentCopyIcon />} onClick={() => void handleCopy()}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button variant="outlined" size="small" startIcon={<DownloadIcon />} onClick={handleDownload}>
              Download
            </Button>
          </Stack>
          <Paper
            variant="outlined"
            component="pre"
            aria-label="Exported layout pack"
            sx={{ m: 0, p: 2, maxHeight: 300, overflow: 'auto', fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre' }}
          >
            {exportedText}
          </Paper>
        </Box>
      )}

      <Divider sx={{ my: 4 }} />

      {/* Import Section */}
      <Typography variant="h6" gutterBottom>
        Import Layout Pack
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Paste a TOML pack below or upload a .toml file. Preview the contents before applying.
      </Typography>

      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button variant="outlined" component="label" startIcon={<UploadFileIcon />} size="small">
          Upload .toml
          <input type="file" accept=".toml" hidden onChange={handleFileUpload} />
        </Button>
      </Stack>

      <TextField
        fullWidth
        multiline
        minRows={6}
        maxRows={12}
        placeholder="Paste TOML pack content here..."
        value={importText}
        onChange={(e) => handleImportTextChange(e.target.value)}
        slotProps={{ input: { 'aria-label': 'Pack TOML content' } }}
        sx={{ mb: 2, fontFamily: 'monospace', '& textarea': { fontFamily: 'monospace', fontSize: 13 } }}
      />

      <Button variant="outlined" onClick={handleParseImport} disabled={!importText.trim()} sx={{ mb: 2 }}>
        Parse & Preview
      </Button>

      {parseError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {parseError}
        </Alert>
      )}

      {packPreview && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Pack Preview
          </Typography>
          <Typography variant="body2">
            <strong>Name:</strong> {packPreview.name}
          </Typography>
          {packPreview.author && (
            <Typography variant="body2">
              <strong>Author:</strong> {packPreview.author}
            </Typography>
          )}
          {packPreview.description && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {packPreview.description}
            </Typography>
          )}
          <Typography variant="body2">
            <strong>Pages:</strong> {packPreview.pages.length} ({packPreview.pages.join(', ')})
          </Typography>
          {packPreview.customPages.length > 0 && (
            <Typography variant="body2">
              <strong>Custom Pages:</strong> {packPreview.customPages.join(', ')}
            </Typography>
          )}
          {packPreview.shapes.length > 0 && (
            <Typography variant="body2">
              <strong>Panel shapes:</strong> {packPreview.shapes.join(', ')}
            </Typography>
          )}
          {packPreview.scenes && (
            <Typography variant="body2">
              <strong>Scenes:</strong> {packPreview.scenes}
            </Typography>
          )}
          <Typography variant="body2">
            <strong>Theme:</strong> {packPreview.hasTheme ? 'Included' : 'Not included'}
          </Typography>

          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button variant="outlined" color="primary" onClick={() => handleApply('merge')}>
              Merge
            </Button>
            <Button variant="outlined" color="warning" onClick={() => handleApply('replace')}>
              Replace
            </Button>
          </Stack>
        </Paper>
      )}

      {/* Confirm Dialog */}
      <Dialog open={confirmDialogOpen} onClose={() => setConfirmDialogOpen(false)}>
        <DialogTitle>
          {pendingMode === 'replace' ? 'Replace All Layouts?' : 'Merge Layout Pack?'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {pendingMode === 'replace'
              ? 'This will remove all existing layouts and custom pages, replacing them with the pack contents. This cannot be undone.'
              : 'This will add new layouts and custom pages from the pack without overwriting existing ones. Existing layouts are preserved.'}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={confirmApply}
            color={pendingMode === 'replace' ? 'warning' : 'primary'}
            variant="contained"
          >
            {pendingMode === 'replace' ? 'Replace' : 'Merge'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}