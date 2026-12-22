import { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import type { GalleryIndex, LayoutPack } from '@/layout/contracts';
import { fetchGalleryIndex, fetchGalleryPack } from '@/packs/galleryClient';
import { applyPack } from '@/packs/packImport';
import { StartersTab } from './StartersTab';

interface GalleryPackEntry {
  id: string;
  name: string;
  author: string;
  description: string;
  path: string;
  tags?: string[];
}

/** Ready-made setups: the built-in starters (work offline), then packs shared by the community. */
export function GalleryTab() {
  return (
    <>
      <StartersTab />
      <Divider />
      <CommunityPacks />
    </>
  );
}

function CommunityPacks() {
  const [index, setIndex] = useState<GalleryIndex | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Preview state
  const [previewPack, setPreviewPack] = useState<LayoutPack | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<'merge' | 'replace'>('merge');

  useEffect(() => {
    let cancelled = false;

    fetchGalleryIndex().then((result) => {
      if (cancelled) return;
      if (result.ok && result.data) {
        setIndex(result.data);
      } else {
        setError(result.error ?? 'Failed to load gallery');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredPacks: GalleryPackEntry[] = index
    ? index.packs.filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
        );
      })
    : [];

  const handlePreview = useCallback(async (entry: GalleryPackEntry) => {
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewPack(null);

    const result = await fetchGalleryPack(entry.path);
    if (result.ok && result.data) {
      setPreviewPack(result.data);
    } else {
      setPreviewError(result.error ?? 'Failed to load pack');
    }
    setPreviewLoading(false);
  }, []);

  const handleApply = useCallback(
    (mode: 'merge' | 'replace') => {
      if (!previewPack) return;
      setPendingMode(mode);
      setConfirmOpen(true);
    },
    [previewPack],
  );

  const confirmApply = useCallback(() => {
    if (!previewPack) return;
    applyPack(previewPack, pendingMode);
    setConfirmOpen(false);
    setPreviewPack(null);
  }, [previewPack, pendingMode]);

  if (loading) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
        <CircularProgress size={32} />
        <Typography color="text.secondary">Loading gallery...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ py: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button variant="outlined" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ py: 3 }}>
      <Typography variant="h6" gutterBottom>
        Community packs
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Browse layout packs shared by the community. Click a pack to preview its contents before importing.
      </Typography>

      <TextField
        fullWidth
        size="small"
        placeholder="Search packs by name, author, or tag..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        slotProps={{
          input: {
            startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
            'aria-label': 'Search gallery packs',
          },
        }}
        sx={{ mb: 3 }}
      />

      {filteredPacks.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            {searchQuery ? 'No packs match your search.' : 'No packs available in the gallery yet.'}
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {filteredPacks.map((entry) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={entry.id}>
              <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    {entry.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                    by {entry.author}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {entry.description}
                  </Typography>
                  {entry.tags && entry.tags.length > 0 && (
                    <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }} useFlexGap>
                      {entry.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                      ))}
                    </Stack>
                  )}
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<CloudDownloadIcon />}
                    onClick={() => void handlePreview(entry)}
                  >
                    Preview
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Preview Dialog */}
      <Dialog open={!!previewPack || previewLoading || !!previewError} onClose={() => { setPreviewPack(null); setPreviewError(null); }} maxWidth="sm" fullWidth>
        <DialogTitle>Pack Preview</DialogTitle>
        <DialogContent>
          {previewLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={32} />
            </Box>
          )}
          {previewError && <Alert severity="error">{previewError}</Alert>}
          {previewPack && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>
                {previewPack.pack.name}
              </Typography>
              {previewPack.pack.author && (
                <Typography variant="body2" color="text.secondary">
                  Author: {previewPack.pack.author}
                </Typography>
              )}
              {previewPack.pack.description && (
                <Typography variant="body2" sx={{ mb: 2 }}>
                  {previewPack.pack.description}
                </Typography>
              )}
              <Typography variant="body2">
                <strong>Pages:</strong> {Object.keys(previewPack.layouts).length} ({Object.keys(previewPack.layouts).join(', ')})
              </Typography>
              {previewPack.customPages && previewPack.customPages.length > 0 && (
                <Typography variant="body2">
                  <strong>Custom Pages:</strong> {previewPack.customPages.map((p) => p.title).join(', ')}
                </Typography>
              )}
              <Typography variant="body2">
                <strong>Theme:</strong> {previewPack.theme ? 'Included' : 'Not included'}
              </Typography>

              <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
                <Button variant="contained" color="primary" onClick={() => handleApply('merge')}>
                  Merge
                </Button>
                <Button variant="outlined" color="warning" onClick={() => handleApply('replace')}>
                  Replace
                </Button>
              </Stack>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPreviewPack(null); setPreviewError(null); }}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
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
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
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