/**
 * Main designer component with three-pane layout:
 * (1) Data Source Picker + Variable Binding panel
 * (2) HTML/CSS editor textarea
 * (3) Live Preview pane
 *
 * Calls onSave with complete CustomPanelTemplate.
 */

import { useState, useCallback, useMemo, useRef } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import type {
  ComponentDesignerProps,
  CustomPanelTemplate,
  VariableBinding,
  DataSourceDescriptor,
} from './types';
import { getAvailableDataSources, getDataSourceById } from './dataSourceRegistry';
import { DataSourcePicker } from './DataSourcePicker';
import { VariableBindingEditor } from './VariableBindingEditor';
import { CssPropertyEditor } from './CssPropertyEditor';
import { TemplatePreview } from './TemplatePreview';
import { downloadTemplate, parseTemplateFile, templateLimitErrors } from './templateFile';

const DEFAULT_HTML = `<div class="widget-card">
  <h2 class="widget-title">{{title}}</h2>
  <div class="widget-value">{{value}}</div>
  <p class="widget-desc">{{description}}</p>
</div>`;

const DEFAULT_CSS = `.widget-card {
  padding: 16px;
  border-radius: 8px;
  background-color: #ffffff;
  border: 1px solid #e0e0e0;
}
.widget-title {
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}
.widget-value {
  font-size: 32px;
  font-weight: bold;
  color: #333;
}
.widget-desc {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}`;

function generateId(): string {
  return `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Resolve a simple dot-notation JSON path against an object */
function resolveJsonPath(obj: unknown, path: string): unknown {
  if (!path || !obj) return undefined;
  // Strip leading $. if present
  const cleanPath = path.startsWith('$.') ? path.slice(2) : path.startsWith('$') ? path.slice(1) : path;
  const parts = cleanPath.split('.').filter(Boolean);
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function ComponentDesigner({ initialTemplate, onSave, onCancel }: ComponentDesignerProps) {
  const dataSources = useMemo(() => getAvailableDataSources(), []);

  // Form state
  const [title, setTitle] = useState(initialTemplate?.title ?? '');
  const [description, setDescription] = useState(initialTemplate?.description ?? '');
  const [html, setHtml] = useState(initialTemplate?.html ?? DEFAULT_HTML);
  const [css, setCss] = useState(initialTemplate?.css ?? DEFAULT_CSS);
  const [bindings, setBindings] = useState<VariableBinding[]>(
    initialTemplate?.bindingDetails ?? [],
  );
  const [selectedDataSourceId, setSelectedDataSourceId] = useState<string | null>(
    initialTemplate?.designerMeta?.dataSources?.[0] ?? null,
  );

  // Resolve mock data for preview based on current bindings
  const resolvedData = useMemo(() => {
    const data: Record<string, unknown> = {};
    for (const binding of bindings) {
      if (!binding.variableName || !binding.dataSourceId) continue;
      const ds = getDataSourceById(binding.dataSourceId);
      if (!ds?.sampleResponse) continue;
      const value = resolveJsonPath(ds.sampleResponse, binding.jsonPath);
      data[binding.variableName] = value ?? binding.fallback ?? '';
    }
    // Add some default values for common template variables
    if (!data.title) data.title = title || 'Widget Title';
    if (!data.description) data.description = description || '';
    return data;
  }, [bindings, title, description]);

  const handleDataSourceSelect = useCallback((descriptor: DataSourceDescriptor) => {
    setSelectedDataSourceId(descriptor.id);
  }, []);

  const buildTemplate = useCallback((): CustomPanelTemplate => {
    const dataSourceIds = [...new Set(bindings.map((b) => b.dataSourceId).filter(Boolean))];
    const bindingsRecord: Record<string, string> = {};
    for (const b of bindings) {
      if (b.variableName && b.jsonPath) {
        bindingsRecord[b.variableName] = b.jsonPath;
      }
    }

    return {
      id: initialTemplate?.id ?? generateId(),
      title: title.trim(),
      description: description.trim() || undefined,
      html,
      css,
      bindings: bindingsRecord,
      bindingDetails: bindings,
      designerMeta: {
        version: 1,
        dataSources: dataSourceIds,
        cssVariables: {},
        lastEdited: new Date().toISOString(),
      },
      refreshInterval: 30,
    };
  }, [initialTemplate, title, description, html, css, bindings]);

  const limitErrors = useMemo(
    () =>
      templateLimitErrors({
        html,
        css,
        dataSourceCount: new Set(bindings.map((b) => b.dataSourceId).filter(Boolean)).size,
      }),
    [html, css, bindings],
  );
  const isValid = title.trim().length > 0 && html.trim().length > 0 && limitErrors.length === 0;

  const handleSave = useCallback(() => {
    if (!isValid) return;
    onSave(buildTemplate());
  }, [isValid, buildTemplate, onSave]);

  const [fileMessage, setFileMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = useCallback(() => {
    downloadTemplate(buildTemplate());
  }, [buildTemplate]);

  const handleImportFile = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow re-importing the same file
    if (!file) return;
    const result = parseTemplateFile(await file.text());
    if (!result.ok) {
      setFileMessage({ severity: 'error', text: result.error });
      return;
    }
    const t = result.template;
    setTitle(t.title);
    setDescription(t.description ?? '');
    setHtml(t.html);
    setCss(t.css);
    setBindings(t.bindingDetails);
    setSelectedDataSourceId(t.designerMeta.dataSources[0] ?? null);
    setFileMessage({
      severity: 'success',
      text: `Imported "${t.title}". The editor now shows the imported content; review it, then click Save Template.`,
    });
  }, []);


  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <TextField
          label="Template Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          error={!title.trim()}
          helperText={!title.trim() ? 'Title is required' : ''}
          sx={{ flex: 1 }}
        />
        <TextField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional"
          sx={{ flex: 1 }}
        />
      </Stack>

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Button size="small" startIcon={<UploadFileIcon />} onClick={() => fileInputRef.current?.click()}>
          Import from file
        </Button>
        <Button size="small" startIcon={<DownloadIcon />} onClick={handleExport} disabled={!isValid}>
          Export to file
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Import template file"
          onChange={(e) => void handleImportFile(e)}
        />
        <Typography variant="caption" color="text.secondary">
          Template files contain HTML and CSS that run in a sandbox. Only import files you trust.
        </Typography>
      </Stack>
      {limitErrors.length > 0 && (
        <Alert severity="error">
          This template is too large to be saved: {limitErrors.join(' ')} Shorten it to continue.
        </Alert>
      )}
      {fileMessage && (
        <Alert severity={fileMessage.severity} onClose={() => setFileMessage(null)}>
          {fileMessage.text}
        </Alert>
      )}

      <Divider />

      {/* Three-pane layout */}
      <Box sx={{ display: 'flex', gap: 2, minHeight: 500 }}>
        {/* Left pane: Data sources + Bindings */}
        <Paper variant="outlined" sx={{ p: 2, width: 320, flexShrink: 0, overflowY: 'auto' }}>
          <DataSourcePicker
            selectedId={selectedDataSourceId}
            onSelect={handleDataSourceSelect}
          />
          <Divider sx={{ my: 2 }} />
          <VariableBindingEditor
            bindings={bindings}
            dataSources={dataSources}
            onChange={setBindings}
          />
        </Paper>

        {/* Center pane: HTML + CSS editors */}
        <Paper variant="outlined" sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
          <Typography variant="subtitle2">HTML Template</Typography>
          <TextField
            fullWidth
            multiline
            minRows={8}
            maxRows={16}
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            slotProps={{
              input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } },
            }}
          />
          <Typography variant="caption" color="text.secondary">
            Use {'{{variableName}}'} syntax to insert bound data values.
          </Typography>

          <Divider />

          <CssPropertyEditor css={css} onChange={setCss} />
        </Paper>

        {/* Right pane: Live Preview */}
        <Paper variant="outlined" sx={{ p: 2, width: 320, flexShrink: 0 }}>
          <TemplatePreview
            html={html}
            css={css}
            resolvedData={resolvedData}
          />
        </Paper>
      </Box>

      {/* Action buttons */}
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'flex-end' }}>
        <Button startIcon={<CancelIcon />} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!isValid}
        >
          Save Template
        </Button>
      </Stack>
    </Box>
  );
}