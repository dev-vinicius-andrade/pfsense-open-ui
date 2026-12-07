import { useState, useCallback } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PaletteIcon from '@mui/icons-material/Palette';
import { useConfigStore } from '@/stores/configStore';
import { colorSchemes } from '@/theme/schemes';
import type { CustomTheme, PaletteOverrides, PaletteColorGroup } from '@/config/schema';

// --- Color field definitions ---

interface ColorFieldDef {
  key: string;
  label: string;
  group?: keyof PaletteOverrides;
  subKey?: keyof PaletteColorGroup | 'default' | 'paper' | 'primary' | 'secondary';
}

const COLOR_GROUPS: Array<{ key: keyof PaletteOverrides; label: string; fields: ColorFieldDef[] }> = [
  {
    key: 'primary',
    label: 'Primary',
    fields: [
      { key: 'primary-main', label: 'Main', group: 'primary', subKey: 'main' },
      { key: 'primary-light', label: 'Light', group: 'primary', subKey: 'light' },
      { key: 'primary-dark', label: 'Dark', group: 'primary', subKey: 'dark' },
      { key: 'primary-contrast', label: 'Contrast Text', group: 'primary', subKey: 'contrastText' },
    ],
  },
  {
    key: 'secondary',
    label: 'Secondary',
    fields: [
      { key: 'secondary-main', label: 'Main', group: 'secondary', subKey: 'main' },
      { key: 'secondary-light', label: 'Light', group: 'secondary', subKey: 'light' },
      { key: 'secondary-dark', label: 'Dark', group: 'secondary', subKey: 'dark' },
      { key: 'secondary-contrast', label: 'Contrast Text', group: 'secondary', subKey: 'contrastText' },
    ],
  },
  {
    key: 'error',
    label: 'Error',
    fields: [
      { key: 'error-main', label: 'Main', group: 'error', subKey: 'main' },
      { key: 'error-light', label: 'Light', group: 'error', subKey: 'light' },
      { key: 'error-dark', label: 'Dark', group: 'error', subKey: 'dark' },
    ],
  },
  {
    key: 'warning',
    label: 'Warning',
    fields: [
      { key: 'warning-main', label: 'Main', group: 'warning', subKey: 'main' },
      { key: 'warning-light', label: 'Light', group: 'warning', subKey: 'light' },
      { key: 'warning-dark', label: 'Dark', group: 'warning', subKey: 'dark' },
    ],
  },
  {
    key: 'info',
    label: 'Info',
    fields: [
      { key: 'info-main', label: 'Main', group: 'info', subKey: 'main' },
      { key: 'info-light', label: 'Light', group: 'info', subKey: 'light' },
      { key: 'info-dark', label: 'Dark', group: 'info', subKey: 'dark' },
    ],
  },
  {
    key: 'success',
    label: 'Success',
    fields: [
      { key: 'success-main', label: 'Main', group: 'success', subKey: 'main' },
      { key: 'success-light', label: 'Light', group: 'success', subKey: 'light' },
      { key: 'success-dark', label: 'Dark', group: 'success', subKey: 'dark' },
    ],
  },
  {
    key: 'background',
    label: 'Background',
    fields: [
      { key: 'bg-default', label: 'Default', group: 'background', subKey: 'default' },
      { key: 'bg-paper', label: 'Paper', group: 'background', subKey: 'paper' },
    ],
  },
  {
    key: 'text',
    label: 'Text',
    fields: [
      { key: 'text-primary', label: 'Primary', group: 'text', subKey: 'primary' },
      { key: 'text-secondary', label: 'Secondary', group: 'text', subKey: 'secondary' },
    ],
  },
  {
    key: 'divider',
    label: 'Divider',
    fields: [
      { key: 'divider', label: 'Color', group: 'divider' as never, subKey: undefined },
    ],
  },
];

// --- Helpers ---

function getColorValue(overrides: PaletteOverrides | undefined, field: ColorFieldDef): string {
  if (!overrides) return '';
  if (field.key === 'divider') return overrides.divider ?? '';
  const group = overrides[field.group!] as Record<string, string> | undefined;
  if (!group) return '';
  return group[field.subKey!] ?? '';
}

function setColorValue(
  overrides: PaletteOverrides | undefined,
  field: ColorFieldDef,
  value: string,
): PaletteOverrides {
  const base: PaletteOverrides = overrides ? { ...overrides } : {};
  if (field.key === 'divider') {
    return { ...base, divider: value || undefined };
  }
  const groupKey = field.group!;
  const subKey = field.subKey!;
  const existing = base[groupKey] as Record<string, string> | undefined;
  const group: Record<string, string> = existing ? { ...existing } : {};
  if (value) {
    group[subKey] = value;
  } else {
    delete group[subKey];
  }
  // Clean empty groups
  if (Object.keys(group).length === 0) {
    delete base[groupKey];
  } else {
    (base as Record<string, unknown>)[groupKey] = group;
  }
  return base;
}

function generateThemeId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || `custom-${Date.now().toString(36)}`;
}

/** Stable module-level fallback so the store selector never allocates per render. */
const EMPTY_CUSTOM_THEMES: CustomTheme[] = [];

// --- Editor Dialog ---

interface ThemeEditorDialogProps {
  open: boolean;
  onClose: () => void;
  editingTheme?: CustomTheme | null;
}

function ThemeEditorDialog({ open, onClose, editingTheme }: ThemeEditorDialogProps) {
  const saveCustomTheme = useConfigStore((s) => s.saveCustomTheme);
  const customThemes = useConfigStore((s) => s.config.customThemes ?? EMPTY_CUSTOM_THEMES);

  const [name, setName] = useState(editingTheme?.name ?? '');
  const [baseScheme, setBaseScheme] = useState(editingTheme?.baseScheme ?? Object.keys(colorSchemes)[0]);
  const [lightOverrides, setLightOverrides] = useState<PaletteOverrides | undefined>(editingTheme?.lightOverrides);
  const [darkOverrides, setDarkOverrides] = useState<PaletteOverrides | undefined>(editingTheme?.darkOverrides);
  const [activeMode, setActiveMode] = useState<'light' | 'dark'>('light');
  const [error, setError] = useState<string | null>(null);

  const handleColorChange = useCallback(
    (field: ColorFieldDef, value: string) => {
      if (activeMode === 'light') {
        setLightOverrides(setColorValue(lightOverrides, field, value));
      } else {
        setDarkOverrides(setColorValue(darkOverrides, field, value));
      }
    },
    [activeMode, lightOverrides, darkOverrides],
  );

  const handleSave = useCallback(() => {
    setError(null);
    if (!name.trim()) {
      setError('Theme name is required.');
      return;
    }
    const id = editingTheme?.id ?? generateThemeId(name);
    // Check duplicate id (only for new themes)
    if (!editingTheme && customThemes.some((t) => t.id === id)) {
      setError(`A theme with id "${id}" already exists. Choose a different name.`);
      return;
    }
    const theme: CustomTheme = {
      id,
      name: name.trim(),
      baseScheme,
      lightOverrides: lightOverrides && Object.keys(lightOverrides).length > 0 ? lightOverrides : undefined,
      darkOverrides: darkOverrides && Object.keys(darkOverrides).length > 0 ? darkOverrides : undefined,
    };
    saveCustomTheme(theme);
    onClose();
  }, [name, baseScheme, lightOverrides, darkOverrides, editingTheme, customThemes, saveCustomTheme, onClose]);

  const currentOverrides = activeMode === 'light' ? lightOverrides : darkOverrides;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{editingTheme ? 'Edit Custom Theme' : 'Create Custom Theme'}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          {/* Name + Base Scheme */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label="Theme Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Custom Theme"
                autoFocus
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                select
                label="Base Scheme"
                value={baseScheme}
                onChange={(e) => setBaseScheme(e.target.value)}
              >
                {Object.entries(colorSchemes).map(([key, scheme]) => (
                  <MenuItem key={key} value={key}>
                    {scheme.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>

          {error && <Alert severity="error">{error}</Alert>}

          <Divider />

          {/* Mode Toggle */}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant={activeMode === 'light' ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setActiveMode('light')}
            >
              Light Overrides
            </Button>
            <Button
              variant={activeMode === 'dark' ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setActiveMode('dark')}
            >
              Dark Overrides
            </Button>
          </Box>

          <Typography variant="body2" color="text.secondary">
            Only colors you change will override the base scheme. Leave a field empty to keep the base value.
          </Typography>

          {/* Color Groups */}
          <Box sx={{ maxHeight: 500, overflowY: 'auto', pr: 1 }}>
            {COLOR_GROUPS.map((group) => (
              <Box key={group.key} sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                  {group.label}
                </Typography>
                <Grid container spacing={1.5}>
                  {group.fields.map((field) => {
                    const value = getColorValue(currentOverrides, field);
                    return (
                      <Grid size={{ xs: 6, sm: 4, md: 3 }} key={field.key}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <input
                            type="color"
                            value={value || '#000000'}
                            onChange={(e) => handleColorChange(field, e.target.value)}
                            style={{
                              width: 32,
                              height: 32,
                              border: 'none',
                              borderRadius: 4,
                              cursor: 'pointer',
                              padding: 0,
                              background: 'transparent',
                            }}
                            aria-label={`${group.label} ${field.label} color`}
                          />
                          <TextField
                            size="small"
                            label={field.label}
                            value={value}
                            onChange={(e) => handleColorChange(field, e.target.value)}
                            placeholder="#"
                            slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: 12 } } }}
                            sx={{ flex: 1 }}
                          />
                        </Box>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            ))}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSave}>
          {editingTheme ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// --- Main Component ---

export function CustomThemeEditor() {
  const customThemes = useConfigStore((s) => s.config.customThemes ?? EMPTY_CUSTOM_THEMES);
  const currentScheme = useConfigStore((s) => s.config.theme.scheme);
  const updateTheme = useConfigStore((s) => s.updateTheme);
  const removeCustomTheme = useConfigStore((s) => s.removeCustomTheme);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<CustomTheme | null>(null);

  const handleCreate = useCallback(() => {
    setEditingTheme(null);
    setDialogOpen(true);
  }, []);

  const handleEdit = useCallback((theme: CustomTheme) => {
    setEditingTheme(theme);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      removeCustomTheme(id);
      // If deleting the active theme, fall back to default
      if (currentScheme === id) {
        updateTheme({ scheme: 'default-teal' });
      }
    },
    [removeCustomTheme, currentScheme, updateTheme],
  );

  const handleActivate = useCallback(
    (id: string) => {
      updateTheme({ scheme: id });
    },
    [updateTheme],
  );

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">Custom Themes</Typography>
        <Button variant="contained" startIcon={<PaletteIcon />} onClick={handleCreate}>
          Create Theme
        </Button>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Create custom themes by picking a base scheme and overriding specific colors.
        Custom themes appear in your theme selector and can be exported via Config (TOML).
      </Typography>

      {customThemes.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <PaletteIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">No custom themes yet. Create one to get started.</Typography>
        </Paper>
      ) : (
        <List disablePadding>
          {customThemes.map((theme) => {
            const isActive = currentScheme === theme.id;
            const baseSchemeName = colorSchemes[theme.baseScheme]?.name ?? theme.baseScheme;
            const overrideCount =
              (theme.lightOverrides ? Object.keys(theme.lightOverrides).length : 0) +
              (theme.darkOverrides ? Object.keys(theme.darkOverrides).length : 0);

            return (
              <ListItem
                key={theme.id}
                sx={{
                  border: 1,
                  borderColor: isActive ? 'primary.main' : 'divider',
                  borderRadius: 1,
                  mb: 1,
                  bgcolor: isActive ? 'action.selected' : 'transparent',
                }}
                secondaryAction={
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    {!isActive && (
                      <Button size="small" onClick={() => handleActivate(theme.id)}>
                        Activate
                      </Button>
                    )}
                    <IconButton size="small" onClick={() => handleEdit(theme)} aria-label={`Edit ${theme.name}`}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleDelete(theme.id)}
                      aria-label={`Delete ${theme.name}`}
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                }
              >
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2">{theme.name}</Typography>
                      {isActive && <Chip label="Active" size="small" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />}
                    </Box>
                  }
                  secondary={
                    <Typography variant="caption" color="text.secondary">
                      Based on {baseSchemeName} · {overrideCount} override{overrideCount !== 1 ? 's' : ''}
                    </Typography>
                  }
                />
              </ListItem>
            );
          })}
        </List>
      )}

      <ThemeEditorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editingTheme={editingTheme}
      />
    </Box>
  );
}