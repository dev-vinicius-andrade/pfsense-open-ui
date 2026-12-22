import { useState, useCallback, useId, useMemo } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSnackbar } from 'notistack';
import {
  Alert,
  Autocomplete,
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
  Divider,
  FormControl,
  FormHelperText,
  Grid,
  IconButton,
  InputLabel,
  ListSubheader,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import DashboardIcon from '@mui/icons-material/Dashboard';
import CodeIcon from '@mui/icons-material/Code';
import WidgetsIcon from '@mui/icons-material/Widgets';
import type { CustomWidget, ConfigWidget, TemplateWidget } from '@/config/schema';
import {
  validateTemplateContent,
  validateDuplicateTitle,
  TEMPLATE_MAX_SIZE,
} from '@/pages/dashboard/widgetValidation';
import { useConfigStore } from '@/stores/configStore';
import {
  DATA_SOURCE_REGISTRY,
  getDataSourcesByCategory,
  getDataSourceById,
} from '@/pages/dashboard/dataSourceRegistry';
import { getDisplayComponent } from '@/pages/dashboard/displayTypes/index';
import { ComponentDesigner } from '@/designer/ComponentDesigner';
import { TemplateGallery } from '@/designer/TemplateGallery';
import type { CustomPanelTemplate } from '@/designer/types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type WidgetType = 'config' | 'template';

interface ThresholdEntry {
  value: number;
  color: string;
  label: string;
}

interface FieldMappingEntry {
  apiField: string;
  displayField: string;
}

interface ConfigFormValues {
  title: string;
  description: string;
  dataSource: string;
  displayType: ConfigWidget['displayType'];
  refreshInterval: number;
  accentColor: string;
  fieldMappings: FieldMappingEntry[];
  thresholds: ThresholdEntry[];
}

interface TemplateFormValues {
  title: string;
  description: string;
  template: string;
  css: string;
  apiEndpoints: string[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const REFRESH_INTERVALS = [5, 10, 15, 30, 60, 120, 300] as const;

const EMPTY_WIDGETS: CustomWidget[] = [];

const DISPLAY_TYPES: { value: ConfigWidget['displayType']; label: string }[] = [
  { value: 'gauge', label: 'Gauge' },
  { value: 'stat-card', label: 'Stat Card' },
  { value: 'line-chart', label: 'Line Chart' },
  { value: 'bar-chart', label: 'Bar Chart' },
  { value: 'table', label: 'Table' },
  { value: 'list', label: 'List' },
  { value: 'status-indicator', label: 'Status Indicator' },
];

const ACCENT_COLORS = [
  '#26a69a', // teal
  '#42a5f5', // blue
  '#ef5350', // red
  '#66bb6a', // green
  '#ffa726', // orange
  '#ab47bc', // purple
  '#78909c', // grey-blue
  '#ec407a', // pink
];

const CSS_MAX_SIZE = 5120;
const MAX_API_ENDPOINTS = 5;

// Mock data for preview
const MOCK_PREVIEW_DATA: Record<string, unknown> = {
  value: 72,
  cpu_usage: 45,
  memory_usage: 68,
  disk_usage: 52,
  uptime: 864000,
  load_average: [1.2, 0.8, 0.5],
  count: 1250,
  max: 10000,
  usage_percent: 12.5,
  items: [
    { name: 'WAN', status: 'online', ip: '203.0.113.1' },
    { name: 'LAN', status: 'online', ip: '192.168.1.1' },
    { name: 'OPT1', status: 'offline', ip: '10.0.0.1' },
  ],
};

// ---------------------------------------------------------------------------
// Validation Schemas
// ---------------------------------------------------------------------------

const makeConfigFormSchema = (existingTitles: string[]) =>
  z.object({
    title: z
      .string()
      .min(1, 'Title is required')
      .superRefine((value, ctx) => {
        const duplicate = validateDuplicateTitle(value, existingTitles);
        if (duplicate) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: duplicate });
        }
      }),
  description: z.string(),
  dataSource: z.string().min(1, 'Data source is required'),
  displayType: z.enum([
    'gauge', 'stat-card', 'line-chart', 'bar-chart', 'table', 'list', 'status-indicator',
  ]),
  refreshInterval: z.number().min(5).max(300),
  accentColor: z.string(),
  fieldMappings: z.array(z.object({
    apiField: z.string(),
    displayField: z.string(),
  })),
    thresholds: z.array(z.object({
      value: z.number(),
      color: z.string(),
      label: z.string(),
    })),
  });

const makeTemplateFormSchema = (existingTitles: string[]) =>
  z.object({
    title: z
      .string()
      .min(1, 'Title is required')
      .superRefine((value, ctx) => {
        const duplicate = validateDuplicateTitle(value, existingTitles);
        if (duplicate) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: duplicate });
        }
      }),
    description: z.string(),
    template: z
      .string()
      .min(1, 'Template is required')
      .superRefine((value, ctx) => {
        for (const message of validateTemplateContent(value)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        }
      }),
    css: z.string().max(CSS_MAX_SIZE),
    apiEndpoints: z.array(z.string()).max(MAX_API_ENDPOINTS),
  });

// ---------------------------------------------------------------------------
// Helper: generate unique ID
// ---------------------------------------------------------------------------

function generateId(): string {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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

// ---------------------------------------------------------------------------
// Sub-component: Widget List View
// ---------------------------------------------------------------------------

interface WidgetListViewProps {
  widgets: CustomWidget[];
  onAdd: () => void;
  onEdit: (widget: CustomWidget) => void;
  onDelete: (id: string) => void;
}

function WidgetListView({ widgets, onAdd, onEdit, onDelete }: WidgetListViewProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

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

  if (widgets.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <WidgetsIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
        <Typography variant="h6" color="text.secondary" gutterBottom>
          No custom widgets yet
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Create your first custom widget to personalize your dashboard.
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={onAdd}>
          Create Your First Widget
        </Button>
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1">
          {widgets.length} custom widget{widgets.length !== 1 ? 's' : ''}
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={onAdd}>
          Add Widget
        </Button>
      </Box>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Source / Template</TableCell>
              <TableCell align="right">Refresh</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {widgets.map((widget) => (
              <TableRow key={widget.id} hover>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                    {widget.title}
                  </Typography>
                  {widget.description && (
                    <Typography variant="caption" color="text.secondary">
                      {widget.description}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    icon={widget.type === 'config' ? <DashboardIcon /> : <CodeIcon />}
                    label={widget.type === 'config' ? 'Config' : 'Template'}
                    size="small"
                    color={widget.type === 'config' ? 'primary' : 'secondary'}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 200 }}>
                    {widget.type === 'config'
                      ? getDataSourceById(widget.dataSource)?.label ?? widget.dataSource
                      : `${widget.template.slice(0, 40)}...`}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="body2">{widget.refreshInterval}s</Typography>
                </TableCell>
                <TableCell align="right">
                  <IconButton size="small" onClick={() => onEdit(widget)} aria-label={`Edit ${widget.title}`}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => handleDeleteClick(widget.id)}
                    aria-label={`Delete ${widget.title}`}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Widget?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This action cannot be undone. The widget will be removed from your dashboard.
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

// ---------------------------------------------------------------------------
// Sub-component: Config Widget Form
// ---------------------------------------------------------------------------

interface ConfigWidgetFormProps {
  initialValues?: ConfigWidget;
  existingTitles: string[];
  onSave: (values: ConfigFormValues) => void;
  onCancel: () => void;
}

function ConfigWidgetForm({ initialValues, existingTitles, onSave, onCancel }: ConfigWidgetFormProps) {
  const defaultValues: ConfigFormValues = {
    title: initialValues?.title ?? '',
    description: initialValues?.description ?? '',
    dataSource: initialValues?.dataSource ?? '',
    displayType: initialValues?.displayType ?? 'stat-card',
    refreshInterval: initialValues?.refreshInterval ?? 30,
    accentColor: initialValues?.accentColor ?? ACCENT_COLORS[0],
    fieldMappings: initialValues?.fieldMapping
      ? Object.entries(initialValues.fieldMapping).map(([displayField, apiField]) => ({
          apiField,
          displayField,
        }))
      : [],
    thresholds: initialValues?.thresholds?.map((t) => ({
      value: t.value,
      color: t.color,
      label: t.label ?? '',
    })) ?? [],
  };

  const { control, handleSubmit, formState: { errors, isValid } } = useForm<ConfigFormValues>({
    resolver: zodResolver(makeConfigFormSchema(existingTitles)),
    defaultValues,
    mode: 'onChange',
  });

  const dataSourceLabelId = useId();
  const displayTypeLabelId = useId();
  const watchedDisplayType = useWatch({ control, name: 'displayType' });
  const watchedDataSource = useWatch({ control, name: 'dataSource' });
  const watchedFieldMappings = useWatch({ control, name: 'fieldMappings' });
  const watchedRefreshInterval = useWatch({ control, name: 'refreshInterval' });

  const selectedDataSource = useMemo(
    () => getDataSourceById(watchedDataSource),
    [watchedDataSource],
  );

  const showThresholds = watchedDisplayType === 'gauge' || watchedDisplayType === 'stat-card';

  const onSubmit = useCallback(
    (data: ConfigFormValues) => {
      onSave(data);
    },
    [onSave],
  );

  // Preview component
  const DisplayComponent = useMemo(
    () => getDisplayComponent(watchedDisplayType),
    [watchedDisplayType],
  );

  const previewData = useMemo(() => {
    const mapping: Record<string, string> = {};
    for (const fm of watchedFieldMappings) {
      if (fm.apiField && fm.displayField) {
        mapping[fm.displayField] = fm.apiField;
      }
    }
    return { ...MOCK_PREVIEW_DATA, fieldMapping: mapping };
  }, [watchedFieldMappings]);

  const dataSourcesByCategory = useMemo(() => getDataSourcesByCategory(), []);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Grid container spacing={3}>
        {/* Left column: form fields */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={2.5}>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Widget Title"
                  fullWidth
                  required
                  error={!!errors.title}
                  helperText={errors.title?.message}
                />
              )}
            />

            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Description"
                  fullWidth
                  placeholder="Optional description"
                />
              )}
            />

            <Controller
              name="dataSource"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.dataSource}>
                  <InputLabel id={dataSourceLabelId}>Data Source</InputLabel>
                  <Select {...field} labelId={dataSourceLabelId} label="Data Source">
                    {/* MUI Select needs its options as direct children: no <optgroup> or fragments. */}
                    {Array.from(dataSourcesByCategory.entries()).flatMap(([category, sources]) => [
                      <ListSubheader key={`group-${category}`}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </ListSubheader>,
                      ...sources.map((ds) => (
                        <MenuItem key={ds.id} value={ds.id}>
                          {ds.label}
                        </MenuItem>
                      )),
                    ])}
                  </Select>
                  {errors.dataSource && (
                    <FormHelperText>{errors.dataSource.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            {selectedDataSource && (
              <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                <Typography variant="caption">{selectedDataSource.description}</Typography>
              </Alert>
            )}

            <Controller
              name="displayType"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth>
                  <InputLabel id={displayTypeLabelId}>Display Type</InputLabel>
                  <Select {...field} labelId={displayTypeLabelId} label="Display Type">
                    {DISPLAY_TYPES.map((dt) => (
                      <MenuItem key={dt.value} value={dt.value}>
                        {dt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            />

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Refresh Interval: {watchedRefreshInterval}s
              </Typography>
              <Controller
                name="refreshInterval"
                control={control}
                render={({ field }) => (
                  <Slider
                    {...field}
                    min={5}
                    max={300}
                    step={5}
                    marks={REFRESH_INTERVALS.map((v) => ({ value: v, label: `${v}s` }))}
                    valueLabelDisplay="auto"
                    aria-label="Refresh interval"
                  />
                )}
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" gutterBottom>Accent Color</Typography>
              <Controller
                name="accentColor"
                control={control}
                render={({ field }) => (
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    {ACCENT_COLORS.map((color) => (
                      <Box
                        key={color}
                        component="button"
                        type="button"
                        onClick={() => field.onChange(color)}
                        aria-label={`Select color ${color}`}
                        aria-pressed={field.value === color}
                        sx={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          border: field.value === color ? '3px solid' : '2px solid transparent',
                          borderColor: field.value === color ? 'text.primary' : 'transparent',
                          backgroundColor: color,
                          cursor: 'pointer',
                          transition: 'border-color 0.15s',
                          '&:hover': { transform: 'scale(1.1)' },
                          '&:focus-visible': { outline: '2px solid', outlineOffset: 2 },
                        }}
                      />
                    ))}
                  </Stack>
                )}
              />
            </Box>

            {/* Field Mapping */}
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2">Field Mapping</Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                Map API response fields to display fields. Leave empty to use defaults.
              </Typography>
              <Controller
                name="fieldMappings"
                control={control}
                render={({ field }) => (
                  <Stack spacing={1}>
                    {field.value.map((entry, index) => (
                      <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <TextField
                          size="small"
                          label="API Field"
                          value={entry.apiField}
                          onChange={(e) => {
                            const next = [...field.value];
                            next[index] = { ...next[index], apiField: e.target.value };
                            field.onChange(next);
                          }}
                          sx={{ flex: 1 }}
                        />
                        <TextField
                          size="small"
                          label="Display Field"
                          value={entry.displayField}
                          onChange={(e) => {
                            const next = [...field.value];
                            next[index] = { ...next[index], displayField: e.target.value };
                            field.onChange(next);
                          }}
                          sx={{ flex: 1 }}
                        />
                        <IconButton
                          size="small"
                          onClick={() => {
                            const next = field.value.filter((_, i) => i !== index);
                            field.onChange(next);
                          }}
                          aria-label="Remove field mapping"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                    <Button
                      size="small"
                      startIcon={<AddIcon />}
                      onClick={() =>
                        field.onChange([...field.value, { apiField: '', displayField: '' }])
                      }
                    >
                      Add Mapping
                    </Button>
                  </Stack>
                )}
              />
            </Box>

            {/* Thresholds - only for gauge and stat-card */}
            {showThresholds && (
              <Box>
                <Typography variant="subtitle2" gutterBottom>Thresholds</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  Define value thresholds that change the widget color.
                </Typography>
                <Controller
                  name="thresholds"
                  control={control}
                  render={({ field }) => (
                    <Stack spacing={1}>
                      {field.value.map((entry, index) => (
                        <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <TextField
                            size="small"
                            label="Value"
                            type="number"
                            value={entry.value}
                            onChange={(e) => {
                              const next = [...field.value];
                              next[index] = { ...next[index], value: Number(e.target.value) };
                              field.onChange(next);
                            }}
                            sx={{ width: 100 }}
                          />
                          <TextField
                            size="small"
                            label="Color"
                            type="color"
                            value={entry.color}
                            onChange={(e) => {
                              const next = [...field.value];
                              next[index] = { ...next[index], color: e.target.value };
                              field.onChange(next);
                            }}
                            sx={{ width: 80 }}
                            slotProps={{ htmlInput: { style: { padding: 4, height: 32 } } }}
                          />
                          <TextField
                            size="small"
                            label="Label"
                            value={entry.label}
                            onChange={(e) => {
                              const next = [...field.value];
                              next[index] = { ...next[index], label: e.target.value };
                              field.onChange(next);
                            }}
                            sx={{ flex: 1 }}
                          />
                          <IconButton
                            size="small"
                            onClick={() => {
                              const next = field.value.filter((_, i) => i !== index);
                              field.onChange(next);
                            }}
                            aria-label="Remove threshold"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      ))}
                      <Button
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() =>
                          field.onChange([...field.value, { value: 0, color: '#ef5350', label: '' }])
                        }
                      >
                        Add Threshold
                      </Button>
                    </Stack>
                  )}
                />
              </Box>
            )}
          </Stack>
        </Grid>

        {/* Right column: live preview */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              minHeight: 300,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: 'action.hover',
            }}
          >
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
              Live Preview
            </Typography>
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DisplayComponent data={previewData} config={{}} />
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Divider sx={{ my: 3 }} />

      <Stack direction="row" spacing={2} sx={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!isValid}>
          Save Widget
        </Button>
      </Stack>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Raw Template Widget Form (advanced fallback)
// ---------------------------------------------------------------------------

interface TemplateWidgetFormProps {
  initialValues?: TemplateWidget;
  existingTitles: string[];
  onSave: (values: TemplateFormValues) => void;
  onCancel: () => void;
}

function TemplateWidgetForm({ initialValues, existingTitles, onSave, onCancel }: TemplateWidgetFormProps) {
  const defaultValues: TemplateFormValues = {
    title: initialValues?.title ?? '',
    description: initialValues?.description ?? '',
    template: initialValues?.template ?? '',
    css: initialValues?.css ?? '',
    apiEndpoints: initialValues?.apiEndpoints ?? [],
  };

  const { control, handleSubmit, formState: { errors, isValid } } = useForm<TemplateFormValues>({
    resolver: zodResolver(makeTemplateFormSchema(existingTitles)),
    defaultValues,
    mode: 'onChange',
  });

  const watchedTemplate = useWatch({ control, name: 'template' });
  const watchedCss = useWatch({ control, name: 'css' });
  const watchedApiEndpoints = useWatch({ control, name: 'apiEndpoints' });

  const availableEndpoints = useMemo(() => {
    return Array.from(DATA_SOURCE_REGISTRY.values()).map((ds) => ({
      id: ds.id,
      label: ds.label,
    }));
  }, []);

  const previewSrcDoc = useMemo(() => {
    const resolvedHtml = watchedTemplate.replace(/\{\{(\w+)\}\}/g, (_, varName) => {
      const value = MOCK_PREVIEW_DATA[varName];
      if (value === undefined || value === null) return '';
      if (typeof value === 'object') return JSON.stringify(value);
      return String(value);
    });
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>* { box-sizing: border-box; margin: 0; padding: 0; } body { font-family: sans-serif; padding: 16px; color: #333; } ${watchedCss}</style></head><body>${resolvedHtml}</body></html>`;
  }, [watchedTemplate, watchedCss]);

  const onSubmit = useCallback(
    (data: TemplateFormValues) => {
      onSave(data);
    },
    [onSave],
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={2.5}>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Widget Title"
                  fullWidth
                  required
                  error={!!errors.title}
                  helperText={errors.title?.message}
                />
              )}
            />

            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Description"
                  fullWidth
                  placeholder="Optional description"
                />
              )}
            />

            <Box>
              <Controller
                name="template"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="HTML Template"
                    fullWidth
                    multiline
                    minRows={8}
                    maxRows={20}
                    error={!!errors.template}
                    helperText={
                      errors.template?.message ??
                      `${field.value.length} / ${TEMPLATE_MAX_SIZE} characters`
                    }
                    slotProps={{
                      input: {
                        sx: { fontFamily: 'monospace', fontSize: '0.85rem' },
                      },
                    }}
                  />
                )}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                Available variables: {'{{data.*}}'}, {'{{config.*}}'}, {'{{theme.*}}'}
              </Typography>
            </Box>

            <Box>
              <Controller
                name="css"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Custom CSS"
                    fullWidth
                    multiline
                    minRows={4}
                    maxRows={12}
                    error={!!errors.css}
                    helperText={
                      errors.css?.message ??
                      `${field.value.length} / ${CSS_MAX_SIZE} characters`
                    }
                    slotProps={{
                      input: {
                        sx: { fontFamily: 'monospace', fontSize: '0.85rem' },
                      },
                    }}
                  />
                )}
              />
            </Box>

            <Box>
              <Controller
                name="apiEndpoints"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    multiple
                    options={availableEndpoints}
                    getOptionLabel={(opt) => opt.label}
                    value={availableEndpoints.filter((ep) => field.value.includes(ep.id))}
                    onChange={(_, newValue) => {
                      field.onChange(newValue.map((v) => v.id));
                    }}
                    limitTags={3}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="API Endpoints"
                        placeholder="Select endpoints"
                        error={!!errors.apiEndpoints}
                        helperText={
                          errors.apiEndpoints?.message ??
                          `${field.value.length} / ${MAX_API_ENDPOINTS} endpoints`
                        }
                      />
                    )}
                  />
                )}
              />
              {watchedApiEndpoints.length > 0 && (
                <Alert severity="info" variant="outlined" sx={{ mt: 1, py: 0.5 }}>
                  <Typography variant="caption">
                    Whitelisted: {watchedApiEndpoints.map((ep) => getDataSourceById(ep)?.endpoint ?? ep).join(', ')}
                  </Typography>
                </Alert>
              )}
            </Box>
          </Stack>
        </Grid>

        {/* Right column: preview iframe */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              minHeight: 300,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: 'action.hover',
            }}
          >
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
              Live Preview
            </Typography>
            <Box
              component="iframe"
              srcDoc={previewSrcDoc}
              sandbox="allow-scripts"
              title="Template preview"
              sx={{
                width: '100%',
                flex: 1,
                minHeight: 250,
                border: 'none',
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
            />
          </Paper>
        </Grid>
      </Grid>

      <Divider sx={{ my: 3 }} />

      <Stack direction="row" spacing={2} sx={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!isValid}>
          Save Widget
        </Button>
      </Stack>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Main Component: WidgetBuilderTab
// ---------------------------------------------------------------------------

export function WidgetBuilderTab() {
  const customWidgetsState = useConfigStore((s) => s.config.dashboard.customWidgets);
  const customWidgets = customWidgetsState ?? EMPTY_WIDGETS;
  const addCustomWidget = useConfigStore((s) => s.addCustomWidget);
  const updateCustomWidget = useConfigStore((s) => s.updateCustomWidget);
  const removeCustomWidget = useConfigStore((s) => s.removeCustomWidget);
  const saveTemplateAsWidget = useConfigStore((s) => s.saveTemplateAsWidget);
  const { enqueueSnackbar } = useSnackbar();

  const [view, setView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingWidget, setEditingWidget] = useState<CustomWidget | null>(null);
  const [selectedType, setSelectedType] = useState<WidgetType>('config');
  const [useVisualDesigner, setUseVisualDesigner] = useState(true);
  // A template read from a file, shown in the designer for review; not saved until the user saves.
  const [importedTemplate, setImportedTemplate] = useState<CustomPanelTemplate | null>(null);

  const handleAdd = useCallback(() => {
    setEditingWidget(null);
    setSelectedType('config');
    setUseVisualDesigner(true);
    setView('create');
  }, []);

  const handleEdit = useCallback((widget: CustomWidget) => {
    setEditingWidget(widget);
    setSelectedType(widget.type);
    // Auto-enable visual designer for template widgets that have designer metadata
    if (widget.type === 'template') {
      const tw = widget as TemplateWidget & { designerMeta?: unknown };
      setUseVisualDesigner(!!tw.designerMeta);
    }
    setView('edit');
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      removeCustomWidget(id);
      enqueueSnackbar('Widget deleted', { variant: 'success' });
    },
    [removeCustomWidget, enqueueSnackbar],
  );

  const handleCancel = useCallback(() => {
    setEditingWidget(null);
    setImportedTemplate(null);
    setView('list');
  }, []);

  const handleSaveConfig = useCallback(
    (values: ConfigFormValues) => {
      const fieldMapping: Record<string, string> = {};
      for (const fm of values.fieldMappings) {
        if (fm.apiField && fm.displayField) {
          fieldMapping[fm.displayField] = fm.apiField;
        }
      }

      const widget: ConfigWidget = {
        id: editingWidget?.id ?? generateId(),
        type: 'config',
        title: values.title,
        description: values.description || undefined,
        dataSource: values.dataSource,
        displayType: values.displayType,
        refreshInterval: values.refreshInterval,
        accentColor: values.accentColor || undefined,
        fieldMapping: Object.keys(fieldMapping).length > 0 ? fieldMapping : undefined,
        thresholds:
          values.thresholds.length > 0
            ? values.thresholds.map((t) => ({
                value: t.value,
                color: t.color,
                label: t.label || undefined,
              }))
            : undefined,
      };

      if (editingWidget) {
        updateCustomWidget(editingWidget.id, widget);
        enqueueSnackbar('Widget updated', { variant: 'success' });
      } else {
        addCustomWidget(widget);
        enqueueSnackbar('Widget created', { variant: 'success' });
      }

      handleCancel();
    },
    [editingWidget, addCustomWidget, updateCustomWidget, enqueueSnackbar, handleCancel],
  );

  const handleSaveTemplateRaw = useCallback(
    (values: TemplateFormValues) => {
      const widget: TemplateWidget = {
        id: editingWidget?.id ?? generateId(),
        type: 'template',
        title: values.title,
        description: values.description || undefined,
        template: values.template,
        css: values.css || undefined,
        apiEndpoints: values.apiEndpoints.length > 0 ? values.apiEndpoints : undefined,
        refreshInterval: 30,
      };

      if (editingWidget) {
        updateCustomWidget(editingWidget.id, widget);
        enqueueSnackbar('Widget updated', { variant: 'success' });
      } else {
        addCustomWidget(widget);
        enqueueSnackbar('Widget created', { variant: 'success' });
      }

      handleCancel();
    },
    [editingWidget, addCustomWidget, updateCustomWidget, enqueueSnackbar, handleCancel],
  );

  const handleSaveDesignerTemplate = useCallback(
    (template: CustomPanelTemplate) => {
      saveTemplateAsWidget(template);
      enqueueSnackbar(
        editingWidget ? 'Template updated' : 'Template created',
        { variant: 'success' },
      );
      handleCancel();
    },
    [editingWidget, saveTemplateAsWidget, enqueueSnackbar, handleCancel],
  );

  const handleGalleryLoad = useCallback(
    (template: CustomPanelTemplate) => {
      // Convert template back to a TemplateWidget for editing
      const widget: TemplateWidget = {
        id: template.id,
        type: 'template',
        title: template.title,
        description: template.description,
        template: template.html,
        css: template.css || undefined,
        refreshInterval: template.refreshInterval,
        accentColor: template.accentColor,
        apiEndpoints: template.designerMeta.dataSources.length > 0
          ? template.designerMeta.dataSources
          : undefined,
        bindings: Object.keys(template.bindings).length > 0
          ? template.bindings
          : undefined,
        designerMeta: template.designerMeta,
      };
      setEditingWidget(widget);
      setSelectedType('template');
      setUseVisualDesigner(true);
      setView('edit');
    },
    [],
  );

  const handleGalleryImport = useCallback((template: CustomPanelTemplate) => {
    setEditingWidget(null);
    setImportedTemplate(template);
    setSelectedType('template');
    setUseVisualDesigner(true);
    setView('create');
  }, []);

  const handleGalleryDuplicate = useCallback(
    (template: CustomPanelTemplate) => {
      const duplicated: CustomPanelTemplate = {
        ...template,
        id: generateId(),
        title: `${template.title} (Copy)`,
        designerMeta: {
          ...template.designerMeta,
          lastEdited: new Date().toISOString(),
        },
      };
      saveTemplateAsWidget(duplicated);
      enqueueSnackbar('Template duplicated', { variant: 'success' });
    },
    [saveTemplateAsWidget, enqueueSnackbar],
  );

  const handleGalleryDelete = useCallback(
    (id: string) => {
      removeCustomWidget(id);
      enqueueSnackbar('Template deleted', { variant: 'success' });
    },
    [removeCustomWidget, enqueueSnackbar],
  );

  // --- Render ---

  if (view === 'list') {
    return (
      <Box>
        <WidgetListView
          widgets={customWidgets}
          onAdd={handleAdd}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
        <Divider sx={{ my: 4 }} />
        <TemplateGallery
          onLoad={handleGalleryLoad}
          onDuplicate={handleGalleryDuplicate}
          onDelete={handleGalleryDelete}
          onImport={handleGalleryImport}
        />
      </Box>
    );
  }

  // Visual designer mode for template widgets
  if (selectedType === 'template' && useVisualDesigner) {
    const initialTemplate =
      editingWidget?.type === 'template'
        ? widgetToTemplate(editingWidget)
        : (importedTemplate ?? undefined);

    return (
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            {view === 'edit' ? 'Edit Template' : 'Create New Template'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" color="text.secondary">Raw HTML/CSS Editor</Typography>
            <Switch
              checked={!useVisualDesigner}
              onChange={() => setUseVisualDesigner((prev) => !prev)}
              size="small"
            />
          </Box>
        </Box>
        <ComponentDesigner
          initialTemplate={initialTemplate}
          onSave={handleSaveDesignerTemplate}
          onCancel={handleCancel}
        />
      </Box>
    );
  }

  // Titles of the other widgets, used for duplicate-title detection
  const otherWidgetTitles = customWidgets
    .filter((w) => w.id !== editingWidget?.id)
    .map((w) => w.title);

  // Create or Edit mode (config widgets or raw template editing)
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">
          {view === 'edit' ? 'Edit Widget' : 'Create New Widget'}
        </Typography>
        {selectedType === 'template' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" color="text.secondary">Visual Designer</Typography>
            <Switch
              checked={useVisualDesigner}
              onChange={() => setUseVisualDesigner((prev) => !prev)}
              size="small"
            />
          </Box>
        )}
      </Box>

      {/* Type selector - only shown during create */}
      {view === 'create' && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Card
              variant="outlined"
              sx={{
                borderColor: selectedType === 'config' ? 'primary.main' : 'divider',
                borderWidth: selectedType === 'config' ? 2 : 1,
              }}
            >
              <CardActionArea onClick={() => setSelectedType('config')}>
                <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <DashboardIcon color={selectedType === 'config' ? 'primary' : 'disabled'} />
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 'medium' }}>
                      Config-Driven
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Select a data source and display type. No coding required.
                    </Typography>
                  </Box>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Card
              variant="outlined"
              sx={{
                borderColor: selectedType === 'template' ? 'primary.main' : 'divider',
                borderWidth: selectedType === 'template' ? 2 : 1,
              }}
            >
              <CardActionArea onClick={() => setSelectedType('template')}>
                <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <CodeIcon color={selectedType === 'template' ? 'primary' : 'disabled'} />
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 'medium' }}>
                      Template-Based
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Visual designer or raw HTML/CSS with access to API data.
                    </Typography>
                  </Box>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Render appropriate form */}
      {selectedType === 'config' ? (
        <ConfigWidgetForm
          initialValues={editingWidget?.type === 'config' ? editingWidget : undefined}
          existingTitles={otherWidgetTitles}
          onSave={handleSaveConfig}
          onCancel={handleCancel}
        />
      ) : (
        <TemplateWidgetForm
          initialValues={editingWidget?.type === 'template' ? editingWidget : undefined}
          existingTitles={otherWidgetTitles}
          onSave={handleSaveTemplateRaw}
          onCancel={handleCancel}
        />
      )}
    </Box>
  );
}