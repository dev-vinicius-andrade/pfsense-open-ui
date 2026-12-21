/**
 * Grid of saved templates with thumbnails.
 * Supports load, duplicate, and delete operations.
 * Templates are stored as template-type custom widgets in configStore.
 */

import { useMemo } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import WidgetsIcon from '@mui/icons-material/Widgets';
import { useState, useCallback, useRef } from 'react';
import { useConfigStore } from '@/stores/configStore';
import type { TemplateWidget } from '@/config/schema';
import type { CustomPanelTemplate, TemplateGalleryProps } from './types';
import { downloadTemplate, parseTemplateFile } from './templateFile';

/** Convert a stored TemplateWidget back to a CustomPanelTemplate for editing */
function widgetToTemplate(widget: TemplateWidget): CustomPanelTemplate {
  const designerWidget = widget as TemplateWidget & {
    bindings?: Record<string, string>;
    designerMeta?: CustomPanelTemplate['designerMeta'];
  };

  return {
    id: widget.id,
    title: widget.title,
    description: widget.description,
    html: widget.template,
    css: widget.css ?? '',
    bindings: designerWidget.bindings ?? {},
    bindingDetails: Object.entries(designerWidget.bindings ?? {}).map(
      ([variableName, jsonPath]) => ({
        variableName,
        jsonPath,
        dataSourceId: '',
      }),
    ),
    designerMeta: designerWidget.designerMeta ?? {
      version: 1,
      dataSources: [],
      cssVariables: {},
    },
    refreshInterval: widget.refreshInterval,
    accentColor: widget.accentColor,
  };
}

/** Stable module-level fallback so the store selector never allocates per render. */
const EMPTY_WIDGETS: TemplateWidget[] = [];

export function TemplateGallery({ onLoad, onDuplicate, onDelete, onImport }: TemplateGalleryProps) {
  const customWidgetsState = useConfigStore((s) => s.config.dashboard.customWidgets);
  const customWidgets = customWidgetsState ?? EMPTY_WIDGETS;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = ''; // allow re-importing the same file
      if (!file) return;
      const result = parseTemplateFile(await file.text());
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setImportError(null);
      onImport?.(result.template);
    },
    [onImport],
  );

  const importControls = onImport ? (
    <>
      <Button size="small" startIcon={<UploadFileIcon />} onClick={() => fileInputRef.current?.click()}>
        Import template
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Import template file"
        onChange={(e) => void handleImportFile(e)}
      />
    </>
  ) : null;
  const importAlert = importError ? (
    <Alert severity="error" onClose={() => setImportError(null)} sx={{ mb: 2 }}>
      {importError}
    </Alert>
  ) : null;

  const templateWidgets = useMemo(
    () => customWidgets.filter((w): w is TemplateWidget => w.type === 'template'),
    [customWidgets],
  );

  const handleDeleteClick = useCallback((id: string) => {
    setPendingDeleteId(id);
    setDeleteDialogOpen(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      onDelete(pendingDeleteId);
    }
    setDeleteDialogOpen(false);
    setPendingDeleteId(null);
  }, [pendingDeleteId, onDelete]);

  if (templateWidgets.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <WidgetsIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 2 }} />
        <Typography variant="body1" color="text.secondary">
          No saved templates yet
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Create your first template using the designer above{onImport ? ', or import one from a file' : ''}.
        </Typography>
        {importAlert && <Box sx={{ mt: 2, textAlign: 'left' }}>{importAlert}</Box>}
        {importControls && <Box sx={{ mt: 2 }}>{importControls}</Box>}
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="subtitle1">Saved Templates ({templateWidgets.length})</Typography>
        {importControls}
      </Box>
      {importAlert}

      <Grid container spacing={2}>
        {templateWidgets.map((widget) => {
          const template = widgetToTemplate(widget);
          // Generate a simple thumbnail from the HTML content
          const thumbnailText = widget.template.replace(/<[^>]*>/g, '').slice(0, 60);

          return (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={widget.id}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardActionArea onClick={() => onLoad(template)} sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Typography variant="subtitle2" noWrap sx={{ flex: 1 }}>
                        {widget.title}
                      </Typography>
                      <Chip label="Template" size="small" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                    </Stack>
                    {widget.description && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                        {widget.description}
                      </Typography>
                    )}
                    <Box
                      sx={{
                        bgcolor: 'action.hover',
                        borderRadius: 1,
                        p: 1,
                        minHeight: 60,
                        fontFamily: 'monospace',
                        fontSize: '0.7rem',
                        overflow: 'hidden',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        color: 'text.secondary',
                      }}
                    >
                      {thumbnailText || '(empty template)'}
                    </Box>
                  </CardContent>
                </CardActionArea>
                <Box sx={{ px: 1, pb: 1, display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                  <IconButton size="small" onClick={() => onLoad(template)} aria-label={`Edit ${widget.title}`}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" onClick={() => downloadTemplate(template)} aria-label={`Export ${widget.title}`}>
                    <DownloadIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" onClick={() => onDuplicate(template)} aria-label={`Duplicate ${widget.title}`}>
                    <ContentCopyIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" color="error" onClick={() => handleDeleteClick(widget.id)} aria-label={`Delete ${widget.title}`}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Template?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This action cannot be undone. The template will be permanently removed.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}