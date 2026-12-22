import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link as RouterLink, useInRouterContext } from 'react-router-dom';
import {
  Drawer,
  Box,
  Typography,
  Button,
  IconButton,
  TextField,
  InputAdornment,
  Chip,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import MemoryIcon from '@mui/icons-material/Memory';
import LanIcon from '@mui/icons-material/Lan';
import MiscellaneousServicesIcon from '@mui/icons-material/MiscellaneousServices';
import ShieldIcon from '@mui/icons-material/Shield';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import DnsIcon from '@mui/icons-material/Dns';
import ViewQuiltIcon from '@mui/icons-material/ViewQuilt';
import ExploreIcon from '@mui/icons-material/Explore';
import TouchAppIcon from '@mui/icons-material/TouchApp';
import TuneIcon from '@mui/icons-material/Tune';
import TableChartIcon from '@mui/icons-material/TableChart';
import WidgetsIcon from '@mui/icons-material/Widgets';
import type { CustomWidget } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { useUiStore } from '@/stores/uiStore';
import type { PanelDefinition, PanelInstance, PanelLayout } from './types';
import {
  buildCatalogItems,
  buildCustomWidgetItems,
  buildGalleryItems,
  categoryLabel,
  filterGalleryItems,
  galleryCategories,
  groupBySource,
  groupGalleryItems,
  type GalleryItem,
  type InstanceGalleryItem,
} from './widgetGallery';
import { usePanelInstanceCommands } from './panelInstanceCommands';
import { isInstanceId } from './panelInstances';
import { listPanelCatalog } from './core/resolvePanelRef';
import { CUSTOM_WIDGET_CATEGORY } from './pagePanels';
import { panelPageTitle } from './pageTitles';

interface AddPanelDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Every panel on the current page (registered panels and instances), visible or hidden. */
  panels: ReadonlyArray<{ definition: PanelDefinition; layout: PanelLayout }>;
  /** Shows a hidden panel on the page. The gallery stays open so several can be added. */
  onAddPanel: (panelId: string) => void;
  /** Page the gallery adds to; used to tell which catalog panels the page already shows. */
  pageId?: string;
  /** Instances already placed on the page. */
  instances?: ReadonlyArray<PanelInstance>;
}

const DRAWER_WIDTH = 420;
/** How long an instance card's button reads "Added" after a click. */
const ADDED_FEEDBACK_MS = 1600;
const CUSTOM_WIDGETS_SETTINGS_PATH = '/ui-preferences?tab=custom-widgets';
const EMPTY_WIDGETS: CustomWidget[] = [];
const EMPTY_INSTANCES: PanelInstance[] = [];

const CATEGORY_ICONS: Record<string, ReactNode> = {
  system: <MemoryIcon />,
  network: <LanIcon />,
  services: <MiscellaneousServicesIcon />,
  security: <ShieldIcon />,
  vpn: <VpnKeyIcon />,
  monitoring: <ShowChartIcon />,
  dns: <DnsIcon />,
  layout: <ViewQuiltIcon />,
  navigation: <ExploreIcon />,
  actions: <TouchAppIcon />,
  settings: <TuneIcon />,
  primary: <TableChartIcon />,
};

function categoryIcon(category: string): ReactNode {
  return CATEGORY_ICONS[category] ?? <WidgetsIcon />;
}

/**
 * Add widget gallery: search, filter by category, add hidden panels back to the page and, inside a
 * LayoutBuilder, place custom widgets and extra copies of any registered panel.
 */
export function AddPanelDrawer({ open, onClose, panels, onAddPanel, pageId, instances }: AddPanelDrawerProps) {
  const titleId = useId();
  const commands = usePanelInstanceCommands();
  const customWidgets = useConfigStore((s) => s.config.dashboard.customWidgets ?? EMPTY_WIDGETS);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [justAdded, setJustAdded] = useState<string | null>(null);
  // Each opening starts with an empty search and no category filter.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setCategory(null);
      setAnnouncement('');
      setJustAdded(null);
    }
  }
  const searchRef = useRef<HTMLInputElement>(null);
  const addButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  // After an Add the card's button disappears; focus moves to the next Add button (or the search box).
  const pendingFocusRef = useRef<string | null>(null);

  const items = useMemo(() => buildGalleryItems(panels), [panels]);

  // Refs the page already shows: its registered panels and its instances.
  const refsOnPage = useMemo(() => {
    const refs = new Set<string>();
    if (pageId) {
      for (const { definition } of panels) {
        if (!isInstanceId(definition.id)) refs.add(`${pageId}:${definition.id}`);
      }
    }
    for (const instance of instances ?? EMPTY_INSTANCES) refs.add(instance.ref);
    return refs;
  }, [panels, pageId, instances]);

  const widgetItems = useMemo(
    () => (commands ? buildCustomWidgetItems(customWidgets, refsOnPage, CUSTOM_WIDGET_CATEGORY) : []),
    [commands, customWidgets, refsOnPage],
  );
  // The catalog is read when the gallery opens; panels register at import time, so it is complete.
  const catalogItems = useMemo(
    () => (commands && open ? buildCatalogItems(listPanelCatalog(), refsOnPage, panelPageTitle) : []),
    [commands, open, refsOnPage],
  );

  const categories = useMemo(
    () => galleryCategories([...items, ...widgetItems, ...catalogItems]),
    [items, widgetItems, catalogItems],
  );
  const activeCategory = category != null && categories.includes(category) ? category : null;
  const filter = { query, category: activeCategory };
  const filtered = filterGalleryItems(items, filter);
  const filteredWidgets = filterGalleryItems(widgetItems, filter);
  const filteredCatalog = filterGalleryItems(catalogItems, filter);
  const groups = groupGalleryItems(filtered);
  const catalogGroups = groupBySource(filteredCatalog);
  const totalHidden = items.filter((item) => item.status === 'hidden').length;
  const hasFilter = query.trim() !== '' || activeCategory != null;
  const matchCount = filtered.length + filteredWidgets.length + filteredCatalog.length;
  const totalCount = items.length + widgetItems.length + catalogItems.length;

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (target == null) return;
    pendingFocusRef.current = null;
    const button = target === '' ? undefined : addButtonRefs.current.get(target);
    (button ?? searchRef.current)?.focus();
  }, [panels]);

  useEffect(() => {
    if (justAdded == null) return;
    const timer = setTimeout(() => setJustAdded(null), ADDED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [justAdded]);

  const handleAdd = (item: GalleryItem) => {
    const index = groups.hidden.findIndex((h) => h.id === item.id);
    const next = groups.hidden[index + 1] ?? groups.hidden[index - 1];
    pendingFocusRef.current = next?.id ?? '';
    setAnnouncement(`${item.title} added to the page.`);
    onAddPanel(item.id);
  };

  const handleAddInstance = (item: InstanceGalleryItem) => {
    if (!commands) return;
    const added = commands.addInstance(item.ref);
    if (added) {
      setJustAdded(item.ref);
      setAnnouncement(`${item.title} added to the page.`);
    } else {
      setAnnouncement(`${item.title} could not be added.`);
    }
  };

  const clearFilters = () => {
    setQuery('');
    setCategory(null);
    searchRef.current?.focus();
  };

  const resultCount = `${matchCount} ${matchCount === 1 ? 'widget' : 'widgets'}`;

  const instanceAction = (item: InstanceGalleryItem, kind: 'widget' | 'panel') => {
    const added = justAdded === item.ref;
    const subject = kind === 'widget' ? `widget ${item.title}` : `${item.title} from ${item.group}`;
    return (
      <Button
        size="small"
        variant="outlined"
        color={added ? 'success' : 'primary'}
        startIcon={added ? <CheckIcon /> : <AddIcon />}
        onClick={() => handleAddInstance(item)}
        aria-label={item.onPage ? `Add another copy of ${subject}` : `Add ${subject} to page`}
        sx={{ whiteSpace: 'nowrap' }}
      >
        {added ? 'Added' : item.onPage ? 'Add another copy' : 'Add to page'}
      </Button>
    );
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      // The edit toolbar sits above the default modal layer; keep the gallery and its backdrop over it.
      sx={{ zIndex: (t) => t.zIndex.tooltip + 3 }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-labelledby': titleId,
          sx: { width: { xs: '100%', sm: DRAWER_WIDTH }, display: 'flex', flexDirection: 'column' },
        },
      }}
    >
      <Box sx={{ p: 2, pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Typography id={titleId} variant="h6" component="h2">
            Add widget
          </Typography>
          <IconButton size="small" onClick={onClose} aria-label="Close add widget gallery">
            <CloseIcon />
          </IconButton>
        </Box>
        <TextField
          inputRef={searchRef}
          autoFocus
          fullWidth
          size="small"
          type="search"
          placeholder="Search widgets"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            htmlInput: { 'aria-label': 'Search widgets' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            },
          }}
        />
        {categories.length > 1 && (
          <Box
            role="group"
            aria-label="Filter by category"
            sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}
          >
            {[null, ...categories].map((c) => {
              const selected = activeCategory === c;
              return (
                <Chip
                  key={c ?? '__all'}
                  label={c == null ? 'All' : categoryLabel(c)}
                  size="small"
                  clickable
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  aria-pressed={selected}
                  onClick={() => setCategory(c)}
                />
              );
            })}
          </Box>
        )}
        <Typography variant="caption" color="text.secondary" role="status" sx={{ display: 'block', mt: 1 }}>
          {resultCount}
          {announcement ? `. ${announcement}` : ''}
        </Typography>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {matchCount === 0 && (hasFilter || totalCount === 0) ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="subtitle2" component="p">
              {totalCount === 0 ? 'This page has no widgets.' : 'No widgets match your search.'}
            </Typography>
            {hasFilter && (
              <Button size="small" onClick={clearFilters} sx={{ mt: 1 }}>
                Clear search and filters
              </Button>
            )}
          </Box>
        ) : (
          <>
            {items.length > 0 && (
              <GallerySection title="Hidden on this page" count={groups.hidden.length}>
                {totalHidden === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Every widget on this page is already showing.
                  </Typography>
                ) : groups.hidden.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No hidden widgets match your search.
                  </Typography>
                ) : (
                  groups.hidden.map((item) => (
                    <GalleryCard
                      key={item.id}
                      title={item.title}
                      description={item.description}
                      category={item.category}
                      muted
                      meta={<StatusCaption hidden />}
                      action={
                        <Button
                          ref={(node: HTMLButtonElement | null) => {
                            if (node) addButtonRefs.current.set(item.id, node);
                            else addButtonRefs.current.delete(item.id);
                          }}
                          size="small"
                          variant="outlined"
                          startIcon={<AddIcon />}
                          onClick={() => handleAdd(item)}
                          aria-label={`Add ${item.title}`}
                          sx={{ whiteSpace: 'nowrap' }}
                        >
                          Add
                        </Button>
                      }
                    />
                  ))
                )}
              </GallerySection>
            )}
            {groups.visible.length > 0 && (
              <GallerySection title="On this page" count={groups.visible.length}>
                {groups.visible.map((item) => (
                  <GalleryCard
                    key={item.id}
                    title={item.title}
                    description={item.description}
                    category={item.category}
                    meta={<StatusCaption hidden={false} />}
                  />
                ))}
              </GallerySection>
            )}
            {commands && (customWidgets.length === 0 ? !hasFilter : filteredWidgets.length > 0) && (
              <GallerySection title="Your widgets" count={filteredWidgets.length}>
                {customWidgets.length === 0 ? (
                  <NoCustomWidgets onNavigate={onClose} />
                ) : (
                  filteredWidgets.map((item) => (
                    <GalleryCard
                      key={item.ref}
                      title={item.title}
                      description={item.description}
                      category={item.category}
                      meta={
                        <Typography variant="caption" color="text.secondary">
                          {item.typeLabel}
                        </Typography>
                      }
                      action={instanceAction(item, 'widget')}
                    />
                  ))
                )}
              </GallerySection>
            )}
            {commands && catalogGroups.length > 0 && (
              <GallerySection
                title="More panels"
                count={filteredCatalog.length}
                hint="Add a copy of any panel, from this page or another one."
                flat
              >
                {catalogGroups.map(([group, groupItems]) => (
                  <CatalogGroup key={group} title={group}>
                    {groupItems.map((item) => (
                      <GalleryCard
                        key={item.ref}
                        title={item.title}
                        description={item.description}
                        category={item.category}
                        meta={
                          item.onPage ? (
                            <Typography variant="caption" color="success.main">
                              On this page
                            </Typography>
                          ) : undefined
                        }
                        action={instanceAction(item, 'panel')}
                      />
                    ))}
                  </CatalogGroup>
                ))}
              </GallerySection>
            )}
          </>
        )}
      </Box>
    </Drawer>
  );
}

/** Empty state of "Your widgets", with a way to the widget builder. */
function NoCustomWidgets({ onNavigate }: { onNavigate: () => void }) {
  const inRouter = useInRouterContext();
  return (
    <Box component="li" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        No custom widgets yet. Build one in UI Preferences &gt; Custom Widgets.
      </Typography>
      {inRouter && <CustomWidgetsLink onNavigate={onNavigate} />}
    </Box>
  );
}

function CustomWidgetsLink({ onNavigate }: { onNavigate: () => void }) {
  const setLayoutEditMode = useUiStore((s) => s.setLayoutEditMode);
  return (
    <Button
      size="small"
      component={RouterLink}
      to={CUSTOM_WIDGETS_SETTINGS_PATH}
      onClick={() => {
        // Leaving the page ends the edit session, keeping its changes (as Done does).
        onNavigate();
        setLayoutEditMode(false);
      }}
    >
      Open Custom Widgets
    </Button>
  );
}

function StatusCaption({ hidden }: { hidden: boolean }) {
  return (
    <Typography variant="caption" color={hidden ? 'text.secondary' : 'success.main'}>
      {hidden ? 'Hidden' : 'Visible'}
    </Typography>
  );
}

function GallerySection({
  title,
  count,
  hint,
  flat = false,
  children,
}: {
  title: string;
  count: number;
  hint?: string;
  /** Children bring their own lists (grouped sections). */
  flat?: boolean;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography
        id={headingId}
        variant="overline"
        component="h3"
        color="text.secondary"
        sx={{ display: 'block', lineHeight: 1.5, mb: hint ? 0.25 : 1 }}
      >
        {title} ({count})
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
          {hint}
        </Typography>
      )}
      {flat ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{children}</Box>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {children}
        </Box>
      )}
    </Box>
  );
}

function CatalogGroup({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <Box role="group" aria-labelledby={headingId}>
      <Typography id={headingId} variant="subtitle2" component="h4" sx={{ mb: 0.75 }}>
        {title}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {children}
      </Box>
    </Box>
  );
}

function GalleryCard({
  title,
  description,
  category,
  muted = false,
  meta,
  action,
}: {
  title: string;
  description: string;
  category: string;
  /** Grey icon, for panels that are not on the page. */
  muted?: boolean;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Paper
      component="li"
      variant="outlined"
      aria-label={title}
      sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5 }}
    >
      <Box
        aria-hidden
        sx={{
          flexShrink: 0,
          width: 48,
          height: 48,
          borderRadius: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'action.hover',
          color: muted ? 'text.secondary' : 'primary.main',
        }}
      >
        {categoryIcon(category)}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle2" component="p" noWrap>
          {title}
        </Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {description}
          </Typography>
        )}
        {(category || meta) && (
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.75 }}>
            {category && <Chip label={categoryLabel(category)} size="small" variant="outlined" />}
            {meta}
          </Box>
        )}
      </Box>
      {action && <Box sx={{ flexShrink: 0, alignSelf: 'center' }}>{action}</Box>}
    </Paper>
  );
}
