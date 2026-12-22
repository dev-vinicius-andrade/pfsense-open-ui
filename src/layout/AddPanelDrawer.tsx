import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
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
import type { PanelDefinition, PanelLayout } from './types';
import {
  buildGalleryItems,
  categoryLabel,
  filterGalleryItems,
  galleryCategories,
  groupGalleryItems,
  type GalleryItem,
} from './widgetGallery';

interface AddPanelDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Every panel registered on the current page, visible or hidden. */
  panels: ReadonlyArray<{ definition: PanelDefinition; layout: PanelLayout }>;
  /** Shows a hidden panel on the page. The gallery stays open so several can be added. */
  onAddPanel: (panelId: string) => void;
}

const DRAWER_WIDTH = 420;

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

/** Add widget gallery: search, filter by category and add hidden panels back to the page. */
export function AddPanelDrawer({ open, onClose, panels, onAddPanel }: AddPanelDrawerProps) {
  const titleId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // Each opening starts with an empty search and no category filter.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setCategory(null);
      setAnnouncement('');
    }
  }
  const searchRef = useRef<HTMLInputElement>(null);
  const addButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  // After an Add the card's button disappears; focus moves to the next Add button (or the search box).
  const pendingFocusRef = useRef<string | null>(null);

  const items = useMemo(() => buildGalleryItems(panels), [panels]);
  const categories = useMemo(() => galleryCategories(items), [items]);
  const activeCategory = category != null && categories.includes(category) ? category : null;
  const filtered = useMemo(
    () => filterGalleryItems(items, { query, category: activeCategory }),
    [items, query, activeCategory],
  );
  const groups = groupGalleryItems(filtered);
  const totalHidden = items.filter((item) => item.status === 'hidden').length;
  const hasFilter = query.trim() !== '' || activeCategory != null;

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (target == null) return;
    pendingFocusRef.current = null;
    const button = target === '' ? undefined : addButtonRefs.current.get(target);
    (button ?? searchRef.current)?.focus();
  }, [panels]);

  const handleAdd = (item: GalleryItem) => {
    const index = groups.hidden.findIndex((h) => h.id === item.id);
    const next = groups.hidden[index + 1] ?? groups.hidden[index - 1];
    pendingFocusRef.current = next?.id ?? '';
    setAnnouncement(`${item.title} added to the page.`);
    onAddPanel(item.id);
  };

  const clearFilters = () => {
    setQuery('');
    setCategory(null);
    searchRef.current?.focus();
  };

  const resultCount = `${filtered.length} ${filtered.length === 1 ? 'widget' : 'widgets'}`;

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
        {filtered.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="subtitle2" component="p">
              {items.length === 0 ? 'This page has no widgets.' : 'No widgets match your search.'}
            </Typography>
            {hasFilter && (
              <Button size="small" onClick={clearFilters} sx={{ mt: 1 }}>
                Clear search and filters
              </Button>
            )}
          </Box>
        ) : (
          <>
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
                    item={item}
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
            {groups.visible.length > 0 && (
              <GallerySection title="On this page" count={groups.visible.length}>
                {groups.visible.map((item) => (
                  <GalleryCard key={item.id} item={item} />
                ))}
              </GallerySection>
            )}
          </>
        )}
      </Box>
    </Drawer>
  );
}

function GallerySection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  const headingId = useId();
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography
        id={headingId}
        variant="overline"
        component="h3"
        color="text.secondary"
        sx={{ display: 'block', lineHeight: 1.5, mb: 1 }}
      >
        {title} ({count})
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {children}
      </Box>
    </Box>
  );
}

function GalleryCard({ item, action }: { item: GalleryItem; action?: ReactNode }) {
  const hidden = item.status === 'hidden';
  return (
    <Paper
      component="li"
      variant="outlined"
      aria-label={item.title}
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
          color: hidden ? 'text.secondary' : 'primary.main',
        }}
      >
        {categoryIcon(item.category)}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle2" component="p" noWrap>
          {item.title}
        </Typography>
        {item.description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {item.description}
          </Typography>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.75 }}>
          {item.category && <Chip label={categoryLabel(item.category)} size="small" variant="outlined" />}
          <Typography variant="caption" color={hidden ? 'text.secondary' : 'success.main'}>
            {hidden ? 'Hidden' : 'Visible'}
          </Typography>
        </Box>
      </Box>
      {action && <Box sx={{ flexShrink: 0, alignSelf: 'center' }}>{action}</Box>}
    </Paper>
  );
}
