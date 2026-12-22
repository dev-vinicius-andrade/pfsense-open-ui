import { createElement, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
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
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Radio,
  RadioGroup,
  Slider,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import DeleteIcon from '@mui/icons-material/Delete';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import TableRowsIcon from '@mui/icons-material/TableRows';
import CircleOutlinedIcon from '@mui/icons-material/CircleOutlined';
import { PageHeader } from '@/components/shared/PageHeader';
import { useConfigStore } from '@/stores/configStore';
import { colorSchemes } from '@/theme/schemes';
import { FontFamilyControl } from './FontFamilyControl';
import { PanelShapeControl } from './PanelShapeControl';
import { BackdropControl } from './BackdropControl';
import { DEFAULT_NAV_ITEMS, resolveNavLabel, resolveNavOrder, type NavItemConfig } from '@/components/layout/navConfig';
import { getIcon } from '@/components/layout/iconRegistry';
import { PAGE_REGISTRY, getPagesByCategory, getPageById, getCategoryLabel } from '@/components/layout/pageRegistry';
import { SettingsSectionNav } from './SettingsSectionNav';
import { SettingsHelp } from './SettingsHelp';
import {
  DEFAULT_SETTINGS_SECTION,
  SETTINGS_SECTIONS,
  isSettingsSectionId,
  LEGACY_SETTINGS_SECTIONS,
  type SettingsSectionId,
} from './settingsSections';
import { ThemePreviewCard } from './ThemePreviewCard';
import { WidgetBuilderTab } from './WidgetBuilderTab';
import { TomlConfigTab } from './TomlConfigTab';
import { CustomThemeEditor } from './CustomThemeEditor';
import { PacksTab } from './PacksTab';
import { GalleryTab } from './GalleryTab';
import { ComponentDefaultsTab } from './ComponentDefaultsTab';
import { NavPositionControl } from './NavPositionControl';
import { ShortcutBindingsEditor } from './ShortcutBindingsEditor';
import { BrandingLoginTab } from './BrandingLoginTab';
import { ScenesTab } from './ScenesTab';
import type { AppConfig, PanelDefaults } from '@/config/schema';
import { defaultPanelDefaults } from '@/config/defaults';
import { getPanelsForPage } from '@/layout/panelRegistry';
import { getPagePanelDefinitions } from '@/layout/pagePanels';
import { loadPageLayout, savePageLayout, resetPageLayout } from '@/layout/layoutStorage';
import { movePanel, orderPanels, setPanelVisible } from '@/layout/panelOrder';
import type { PageLayout } from '@/layout/types';
// Side-effect import: registers the dashboard panels listed in the Dashboard tab
import '@/pages/dashboard/panels';

const THEME_MODES = ['light', 'dark', 'auto'] as const;

const LAYOUT_PRESETS: { value: AppConfig['layout']['preset']; label: string; description: string }[] = [
  { value: 'enterprise', label: 'Enterprise', description: 'Dense sidebar, compact tables, data-focused' },
  { value: 'relaxed', label: 'Relaxed', description: 'Full sidebar, spacious cards, comfortable reading' },
  { value: 'custom', label: 'Custom', description: 'Configure your own layout parameters' },
];

const TAB_ORIENTATIONS: { value: NonNullable<AppConfig['layout']['tabOrientation']>; label: string; icon: React.ElementType }[] = [
  { value: 'top', label: 'Top', icon: TableRowsIcon },
  { value: 'bottom', label: 'Bottom', icon: TableRowsIcon },
  { value: 'left', label: 'Left', icon: ViewColumnIcon },
  { value: 'right', label: 'Right', icon: ViewColumnIcon },
];

/** A menu item shown by its resolved name and icon; the stable id is only a small caption. */
function NavItemName({
  item,
  customLabels,
  customIcons,
}: {
  item: NavItemConfig;
  customLabels: Record<string, string>;
  customIcons: Record<string, string>;
}) {
  const label = resolveNavLabel(item.id, customLabels);
  const icon = createElement(getIcon(customIcons[item.id] ?? item.icon, CircleOutlinedIcon), {
    fontSize: 'small',
    color: 'action',
    'aria-hidden': true,
  });
  const renamed = label !== item.label;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {icon}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" component="span" sx={{ display: 'block' }}>
          {label}
        </Typography>
        <Typography variant="caption" color="text.secondary" component="span" sx={{ display: 'block' }}>
          {renamed ? `Default: ${item.label} · ID: ${item.id}` : `ID: ${item.id}`}
        </Typography>
      </Box>
    </Box>
  );
}

export function SettingsPage() {
  const config = useConfigStore((s) => s.config);
  const baseConfig = useConfigStore((s) => s.baseConfig);
  const updateTheme = useConfigStore((s) => s.updateTheme);
  const updateLayout = useConfigStore((s) => s.updateLayout);
  const updateMenu = useConfigStore((s) => s.updateMenu);
  const resetToDefaults = useConfigStore((s) => s.resetToDefaults);

  // The active tab lives in `?tab=` so other screens can link to a section (e.g. ?tab=gallery).
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tabParam = LEGACY_SETTINGS_SECTIONS[rawTab ?? ''] ?? rawTab;
  const activeTab: SettingsSectionId = isSettingsSectionId(tabParam) ? tabParam : DEFAULT_SETTINGS_SECTION;
  const setActiveTab = (tabId: SettingsSectionId) => setSearchParams({ tab: tabId }, { replace: true });
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const handleSchemeSelect = useCallback(
    (scheme: string) => {
      updateTheme({ scheme });
    },
    [updateTheme],
  );

  const handleModeChange = useCallback(
    (_: React.MouseEvent<HTMLElement>, mode: string | null) => {
      if (mode && THEME_MODES.includes(mode as (typeof THEME_MODES)[number])) {
        updateTheme({ mode: mode as AppConfig['theme']['mode'] });
      }
    },
    [updateTheme],
  );

  const handleFontScaleChange = useCallback(
    (_: Event, value: number | number[]) => {
      updateLayout({ fontScale: value as number });
    },
    [updateLayout],
  );

  const handlePanelDefaultChange = useCallback(
    (field: keyof PanelDefaults) => (_: Event, value: number | number[]) => {
      const current = config.layout.panelDefaults ?? {};
      updateLayout({ panelDefaults: { ...current, [field]: value as number } });
    },
    [config.layout.panelDefaults, updateLayout],
  );

  // Back to the administrator's value (config.toml), so the saved override goes away.
  const adminPanelDefaults = baseConfig?.layout.panelDefaults;
  const handleResetPanelDefaults = useCallback(() => {
    updateLayout({ panelDefaults: adminPanelDefaults ? { ...adminPanelDefaults } : undefined });
  }, [adminPanelDefaults, updateLayout]);

  const handlePresetChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      updateLayout({ preset: event.target.value as AppConfig['layout']['preset'] });
    },
    [updateLayout],
  );

  const handleSidebarWidthChange = useCallback(
    (_: Event, value: number | number[]) => {
      updateLayout({ sidebarWidth: value as number });
    },
    [updateLayout],
  );

  const handleDensityChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      updateLayout({ density: event.target.value as 'compact' | 'comfortable' });
    },
    [updateLayout],
  );

  const handleTabOrientationChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      updateLayout({ tabOrientation: event.target.value as AppConfig['layout']['tabOrientation'] });
    },
    [updateLayout],
  );

  const handleToggleHidden = useCallback(
    (id: string) => {
      const hidden = config.menu.hidden ?? [];
      const next = hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id];
      updateMenu({ hidden: next });
    },
    [config.menu.hidden, updateMenu],
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      const favorites = config.menu.favorites ?? [];
      const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id];
      updateMenu({ favorites: next });
    },
    [config.menu.favorites, updateMenu],
  );

  const handleCustomLabelChange = useCallback(
    (id: string, label: string) => {
      const customLabels = { ...(config.menu.customLabels ?? {}) };
      if (label.trim()) {
        customLabels[id] = label;
      } else {
        delete customLabels[id];
      }
      updateMenu({ customLabels });
    },
    [config.menu.customLabels, updateMenu],
  );

  const handleMoveNavItem = useCallback(
    (index: number, direction: -1 | 1) => {
      // The list shown (saved order, then items it misses), so indexes always match the rows.
      const currentOrder = resolveNavOrder(config.menu.order).map((n) => n.id);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= currentOrder.length) return;
      const next = [...currentOrder];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      updateMenu({ order: next });
    },
    [config.menu.order, updateMenu],
  );

  const handleToggleCustomItem = useCallback(
    (pageId: string) => {
      const customItems = config.menu.customItems ?? [];
      const exists = customItems.some((item) => item.id === pageId);
      const next = exists
        ? customItems.filter((item) => item.id !== pageId)
        : [...customItems, { id: pageId }];
      updateMenu({ customItems: next });
    },
    [config.menu.customItems, updateMenu],
  );

  const handleCustomItemLabelChange = useCallback(
    (pageId: string, label: string) => {
      const customItems = (config.menu.customItems ?? []).map((item) => {
        if (item.id !== pageId) return item;
        return label.trim() ? { ...item, label: label.trim() } : { id: item.id };
      });
      updateMenu({ customItems });
    },
    [config.menu.customItems, updateMenu],
  );

  const handleRemoveCustomItem = useCallback(
    (pageId: string) => {
      const customItems = (config.menu.customItems ?? []).filter((item) => item.id !== pageId);
      updateMenu({ customItems });
    },
    [config.menu.customItems, updateMenu],
  );

  const navOrder = resolveNavOrder(config.menu.order);
  const hiddenItems = config.menu.hidden ?? [];
  const favoriteItems = config.menu.favorites ?? [];
  const customLabels = config.menu.customLabels ?? {};
  const customIcons = config.menu.customIcons ?? {};
  const customItems = config.menu.customItems ?? [];
  const customItemIdSet = new Set(customItems.map((item) => item.id));
  const customItemMap = new Map(customItems.map((item) => [item.id, item]));

  const pagesByCategory = getPagesByCategory();

  // All page IDs available for favorites (top-level + sub-pages)
  const allFavoritablePages = PAGE_REGISTRY;

  const renderAppearanceTab = () => (
    <Box sx={{ py: 3 }}>
      <Typography variant="h6" gutterBottom>Color Scheme</Typography>
      <Grid container spacing={2} sx={{ mb: 4 }}>
        {Object.entries(colorSchemes).map(([key, scheme]) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={key}>
            <ThemePreviewCard
              name={scheme.name}
              schemeName={key}
              isSelected={config.theme.scheme === key}
              onSelect={() => handleSchemeSelect(key)}
            />
          </Grid>
        ))}
      </Grid>

      <Divider sx={{ my: 3 }} />

      {/* Custom Themes */}
      <CustomThemeEditor />

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom>Theme Mode</Typography>
      <ToggleButtonGroup
        value={config.theme.mode}
        exclusive
        onChange={handleModeChange}
        aria-label="Theme mode"
        sx={{ mb: 4 }}
      >
        <ToggleButton value="light" aria-label="Light mode">Light</ToggleButton>
        <ToggleButton value="dark" aria-label="Dark mode">Dark</ToggleButton>
        <ToggleButton value="auto" aria-label="Auto mode">Auto</ToggleButton>
      </ToggleButtonGroup>
      <FontFamilyControl />
      <PanelShapeControl />
      <BackdropControl onOpenScenes={() => setActiveTab('scenes')} />

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom>Font Scale</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, maxWidth: 400 }}>
        <Slider
          value={config.layout.fontScale ?? 1.0}
          min={0.8}
          max={1.4}
          step={0.1}
          onChange={handleFontScaleChange}
          valueLabelDisplay="on"
          aria-label="Font scale"
        />
        <Typography variant="body2" color="text.secondary" sx={{ minWidth: 40 }}>
          {((config.layout.fontScale ?? 1.0) * 100).toFixed(0)}%
        </Typography>
      </Box>

      <Divider sx={{ my: 3 }} />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">Panel Defaults</Typography>
        <Button size="small" onClick={handleResetPanelDefaults}>Reset to admin default</Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        These values apply to all panels that do not have a per-panel override.
      </Typography>

      <Grid container spacing={3} sx={{ maxWidth: 600 }}>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Padding ({config.layout.panelDefaults?.padding ?? defaultPanelDefaults.padding}px)</Typography>
          <Slider
            value={config.layout.panelDefaults?.padding ?? defaultPanelDefaults.padding}
            min={0} max={64} step={1}
            onChange={handlePanelDefaultChange('padding')}
            valueLabelDisplay="auto"
            aria-label="Panel padding"
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Font Size ({config.layout.panelDefaults?.fontSize ?? defaultPanelDefaults.fontSize}px)</Typography>
          <Slider
            value={config.layout.panelDefaults?.fontSize ?? defaultPanelDefaults.fontSize}
            min={10} max={32} step={1}
            onChange={handlePanelDefaultChange('fontSize')}
            valueLabelDisplay="auto"
            aria-label="Panel font size"
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Letter Spacing ({(config.layout.panelDefaults?.letterSpacing ?? defaultPanelDefaults.letterSpacing).toFixed(2)})</Typography>
          <Slider
            value={config.layout.panelDefaults?.letterSpacing ?? defaultPanelDefaults.letterSpacing}
            min={-0.1} max={1.0} step={0.01}
            onChange={handlePanelDefaultChange('letterSpacing')}
            valueLabelDisplay="auto"
            aria-label="Panel letter spacing"
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Shadow Depth ({config.layout.panelDefaults?.shadowDepth ?? defaultPanelDefaults.shadowDepth})</Typography>
          <Slider
            value={config.layout.panelDefaults?.shadowDepth ?? defaultPanelDefaults.shadowDepth}
            min={0} max={24} step={1}
            onChange={handlePanelDefaultChange('shadowDepth')}
            valueLabelDisplay="auto"
            aria-label="Panel shadow depth"
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Border Radius ({config.layout.panelDefaults?.borderRadius ?? defaultPanelDefaults.borderRadius}px)</Typography>
          <Slider
            value={config.layout.panelDefaults?.borderRadius ?? defaultPanelDefaults.borderRadius}
            min={0} max={32} step={1}
            onChange={handlePanelDefaultChange('borderRadius')}
            valueLabelDisplay="auto"
            aria-label="Panel border radius"
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Typography variant="subtitle2" gutterBottom>Opacity ({(config.layout.panelDefaults?.opacity ?? defaultPanelDefaults.opacity).toFixed(2)})</Typography>
          <Slider
            value={config.layout.panelDefaults?.opacity ?? defaultPanelDefaults.opacity}
            min={0.1} max={1.0} step={0.01}
            onChange={handlePanelDefaultChange('opacity')}
            valueLabelDisplay="auto"
            aria-label="Panel opacity"
          />
        </Grid>
      </Grid>
    </Box>
  );

  const renderLayoutTab = () => (
    <Box sx={{ py: 3 }}>
      <Typography variant="h6" gutterBottom>Layout Preset</Typography>
      <RadioGroup value={config.layout.preset} onChange={handlePresetChange} sx={{ mb: 3 }}>
        {LAYOUT_PRESETS.map((preset) => (
          <FormControlLabel
            key={preset.value}
            value={preset.value}
            control={<Radio />}
            label={
              <Box>
                <Typography variant="subtitle2">{preset.label}</Typography>
                <Typography variant="caption" color="text.secondary">{preset.description}</Typography>
              </Box>
            }
            sx={{ alignItems: 'flex-start', mb: 1 }}
          />
        ))}
      </RadioGroup>

      {config.layout.preset === 'custom' && (
        <Box sx={{ pl: 4, pt: 2 }}>
          <Divider sx={{ mb: 3 }} />
          <Typography variant="subtitle2" gutterBottom>Sidebar Width</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, maxWidth: 400, mb: 3 }}>
            <Slider
              value={config.layout.sidebarWidth ?? 260}
              min={200}
              max={400}
              step={10}
              onChange={handleSidebarWidthChange}
              valueLabelDisplay="on"
              aria-label="Sidebar width"
            />
            <Typography variant="body2" color="text.secondary" sx={{ minWidth: 50 }}>
              {config.layout.sidebarWidth ?? 260}px
            </Typography>
          </Box>

          <Typography variant="subtitle2" gutterBottom>Density</Typography>
          <RadioGroup
            row
            value={config.layout.density ?? 'comfortable'}
            onChange={handleDensityChange}
          >
            <FormControlLabel value="compact" control={<Radio />} label="Compact" />
            <FormControlLabel value="comfortable" control={<Radio />} label="Comfortable" />
          </RadioGroup>
        </Box>
      )}

      <NavPositionControl />

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom>Tab Position</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Choose how tabs are displayed across all pages. Changes apply immediately.
      </Typography>
      <RadioGroup value={config.layout.tabOrientation ?? 'top'} onChange={handleTabOrientationChange}>
        {TAB_ORIENTATIONS.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <option.icon fontSize="small" color="action" />
                <Typography variant="subtitle2">{option.label}</Typography>
              </Box>
            }
            sx={{ mb: 1 }}
          />
        ))}
      </RadioGroup>
    </Box>
  );

  const renderNavigationTab = () => (
    <Box sx={{ py: 3 }}>
      <Typography variant="h6" gutterBottom>Menu Order</Typography>
      <List dense sx={{ mb: 4, maxWidth: 500 }}>
        {navOrder.map((navItem, index) => {
          const label = resolveNavLabel(navItem.id, customLabels);
          return (
            <ListItem
              key={navItem.id}
              secondaryAction={
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <IconButton
                    size="small"
                    onClick={() => handleMoveNavItem(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${label} up`}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => handleMoveNavItem(index, 1)}
                    disabled={index === navOrder.length - 1}
                    aria-label={`Move ${label} down`}
                  >
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                </Box>
              }
            >
              <ListItemIcon sx={{ minWidth: 32 }}>
                <DragIndicatorIcon fontSize="small" color="disabled" />
              </ListItemIcon>
              <NavItemName item={navItem} customLabels={customLabels} customIcons={customIcons} />
            </ListItem>
          );
        })}
      </List>

      <Divider sx={{ my: 3 }} />

      {/* Pin Pages to Sidebar */}
      <Typography variant="h6" gutterBottom>Pin Pages to Sidebar</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Add specific pages directly to the sidebar for quick access. Pinned pages appear in a separate section above the main navigation.
      </Typography>

      {/* Currently pinned items */}
      {customItems.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Currently Pinned</Typography>
          <List dense sx={{ maxWidth: 600 }}>
            {customItems.map((item) => {
              const pageEntry = getPageById(item.id);
              return (
                <ListItem
                  key={item.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      size="small"
                      onClick={() => handleRemoveCustomItem(item.id)}
                      aria-label={`Remove ${pageEntry?.label ?? item.id}`}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <span>{item.label ?? pageEntry?.label ?? item.id}</span>
                        <Chip
                          label={pageEntry ? getCategoryLabel(pageEntry.category) : ''}
                          size="small"
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.7rem' }}
                        />
                      </Box>
                    }
                  />
                </ListItem>
              );
            })}
          </List>
        </Box>
      )}

      {/* Available pages grouped by category */}
      <Box sx={{ maxHeight: 500, overflowY: 'auto', pr: 1 }}>
        {Array.from(pagesByCategory.entries()).map(([category, pages]) => (
          <Box key={category} sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5, color: 'text.secondary' }}>
              {getCategoryLabel(category)}
            </Typography>
            <List dense disablePadding>
              {pages.map((page) => {
                const isPinned = customItemIdSet.has(page.id);
                const customItem = customItemMap.get(page.id);
                return (
                  <ListItem key={page.id} disablePadding sx={{ pl: 1 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={isPinned}
                          onChange={() => handleToggleCustomItem(page.id)}
                          size="small"
                        />
                      }
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <span>{page.label}</span>
                          {!page.isTopLevel && (
                            <Chip
                              label="Sub-page"
                              size="small"
                              variant="outlined"
                              sx={{ height: 18, fontSize: '0.65rem' }}
                            />
                          )}
                        </Box>
                      }
                      sx={{ mr: 0 }}
                    />
                    {isPinned && (
                      <TextField
                        size="small"
                        placeholder="Override label"
                        value={customItem?.label ?? ''}
                        onChange={(e) => handleCustomItemLabelChange(page.id, e.target.value)}
                        sx={{ ml: 2, width: 160 }}
                        slotProps={{ input: { 'aria-label': `Override label for ${page.label}` } }}
                      />
                    )}
                  </ListItem>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <Divider sx={{ my: 3 }} />

      <Grid container spacing={4}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Typography variant="h6" gutterBottom>Hidden Sections</Typography>
          <List dense>
            {DEFAULT_NAV_ITEMS.map((item) => (
              <ListItem key={item.id} disablePadding>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={hiddenItems.includes(item.id)}
                      onChange={() => handleToggleHidden(item.id)}
                      size="small"
                      slotProps={{ input: { 'aria-label': `Hide ${resolveNavLabel(item.id, customLabels)}` } }}
                    />
                  }
                  label={<NavItemName item={item} customLabels={customLabels} customIcons={customIcons} />}
                  sx={{ py: 0.25 }}
                />
              </ListItem>
            ))}
          </List>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Typography variant="h6" gutterBottom>Favorites</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            Pin items to the quick-access area at the top of the sidebar. Includes all pages.
          </Typography>
          <Box sx={{ maxHeight: 400, overflowY: 'auto', pr: 1 }}>
            <List dense>
              {allFavoritablePages.map((page) => (
                <ListItem key={page.id} disablePadding>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={favoriteItems.includes(page.id)}
                        onChange={() => handleToggleFavorite(page.id)}
                        size="small"
                      />
                    }
                    label={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <span>{page.label}</span>
                        {!page.isTopLevel && (
                          <Chip
                            label={getCategoryLabel(page.category)}
                            size="small"
                            variant="outlined"
                            sx={{ height: 18, fontSize: '0.65rem' }}
                          />
                        )}
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        </Grid>
      </Grid>

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" gutterBottom>Custom Labels</Typography>
      <Grid container spacing={2} sx={{ maxWidth: 600 }}>
        {DEFAULT_NAV_ITEMS.map((item) => (
          <Grid size={{ xs: 12, sm: 6 }} key={item.id}>
            <TextField
              fullWidth
              size="small"
              label={item.label}
              value={customLabels[item.id] ?? ''}
              onChange={(e) => handleCustomLabelChange(item.id, e.target.value)}
              placeholder={item.label}
              helperText={`ID: ${item.id}`}
            />
          </Grid>
        ))}
      </Grid>
    </Box>
  );

  const renderDashboardTab = () => <DashboardPanelsTab />;

  const renderCustomWidgetsTab = () => (
    <Box sx={{ py: 3 }}>
      <WidgetBuilderTab />
    </Box>
  );

  const tabContentMap: Record<SettingsSectionId, React.ReactNode> = {
    appearance: renderAppearanceTab(),
    layout: renderLayoutTab(),
    branding: <BrandingLoginTab onOpenScenes={() => setActiveTab('scenes')} />,
    scenes: <ScenesTab />,
    navigation: renderNavigationTab(),
    dashboard: renderDashboardTab(),
    'component-defaults': <ComponentDefaultsTab />,
    'custom-widgets': renderCustomWidgetsTab(),
    packs: <PacksTab />,
    gallery: <GalleryTab />,
    keyboard: <ShortcutBindingsEditor />,
    toml: <TomlConfigTab />,
  };

  return (
    <Box>
      <PageHeader
        title="UI Preferences"
        subtitle="How this interface looks and behaves for you. The firewall itself is configured under System."
      />

      <SettingsHelp />

      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'stretch', md: 'flex-start' },
          gap: { xs: 2, md: 3 },
        }}
      >
        <Box
          sx={{
            width: { xs: '100%', md: 220 },
            flexShrink: 0,
            position: { md: 'sticky' },
            top: { md: 80 },
          }}
        >
          <SettingsSectionNav activeSection={activeTab} onSelect={setActiveTab} />
        </Box>

        <Paper
          component="section"
          aria-label={SETTINGS_SECTIONS.find((s) => s.id === activeTab)?.label}
          sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 3 }, py: 0 }}
        >
          {tabContentMap[activeTab]}
        </Paper>
      </Box>

      {/* Bottom Actions Bar */}
      <Box sx={{ mt: 3 }}>
        <Button
          variant="outlined"
          color="warning"
          onClick={() => setResetDialogOpen(true)}
        >
          Reset all to admin defaults
        </Button>
      </Box>

      {/* Reset Confirmation Dialog */}
      <Dialog open={resetDialogOpen} onClose={() => setResetDialogOpen(false)}>
        <DialogTitle>Reset all preferences?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Every preference here goes back to the administrator&apos;s value from config.toml (or the built-in
            default). Custom widgets, custom pages, custom themes and scenes you created are removed too. Saved page layouts
            are not changed.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResetDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={() => {
              resetToDefaults();
              setResetDialogOpen(false);
            }}
            color="warning"
            variant="contained"
          >
            Reset
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

const DASHBOARD_PAGE_ID = 'dashboard';

/** Visibility and order of the dashboard's real panels, written to its saved canvas layout. */
function DashboardPanelsTab() {
  const registered = getPanelsForPage(DASHBOARD_PAGE_ID);
  const customWidgets = useConfigStore((s) => s.config.dashboard.customWidgets);
  const [layout, setLayout] = useState(() => loadPageLayout(DASHBOARD_PAGE_ID, registered));
  // Panel instances (copies, custom widgets) are listed too, so reordering never drops them.
  const definitions = getPagePanelDefinitions(DASHBOARD_PAGE_ID, layout, customWidgets ?? []);
  const ordered = orderPanels(layout, definitions);

  const apply = (next: PageLayout) => {
    if (next === layout) return;
    savePageLayout(next);
    setLayout(next);
  };

  const handleReset = () => setLayout(resetPageLayout(DASHBOARD_PAGE_ID, registered));

  return (
    <Box sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, maxWidth: 500 }}>
        <Typography variant="h6">Panel Visibility & Order</Typography>
        <Button size="small" onClick={handleReset}>Reset to default layout</Button>
      </Box>
      <List dense sx={{ maxWidth: 500 }}>
        {ordered.map((panel, index) => {
          const definition = definitions.find((d) => d.id === panel.id);
          const label = definition?.title ?? panel.id;
          return (
            <ListItem
              key={panel.id}
              secondaryAction={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <IconButton
                    size="small"
                    onClick={() => apply(movePanel(layout, definitions, panel.id, -1))}
                    disabled={index === 0}
                    aria-label={`Move ${label} up`}
                  >
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => apply(movePanel(layout, definitions, panel.id, 1))}
                    disabled={index === ordered.length - 1}
                    aria-label={`Move ${label} down`}
                  >
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                  <Switch
                    checked={panel.visible}
                    disabled={definition?.locked}
                    onChange={(e) => apply(setPanelVisible(layout, definitions, panel.id, e.target.checked))}
                    size="small"
                    aria-label={`Toggle ${label} visibility`}
                  />
                </Box>
              }
            >
              <ListItemIcon sx={{ minWidth: 32 }}>
                <DragIndicatorIcon fontSize="small" color="disabled" />
              </ListItemIcon>
              <ListItemText primary={label} secondary={definition?.description} />
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}