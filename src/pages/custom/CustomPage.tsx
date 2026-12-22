import { useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Box, Button, Paper, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SettingsIcon from '@mui/icons-material/Settings';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { usePanelInstanceCommands } from '@/layout/panelInstanceCommands';
import { customPageId } from '@/layout/contracts';
import { useConfigStore } from '@/stores/configStore';
import { useUiStore } from '@/stores/uiStore';
import { NotFoundPage } from '@/pages/NotFoundPage';
import type { CustomPage as CustomPageEntry, CustomPageParent } from '@/config/schema';
import { NewPageDialog } from './NewPageDialog';
import { customPagePath, findCustomPage, findCustomPageBySlug } from './customPageRoutes';

const EMPTY_PAGES: CustomPageEntry[] = [];

function useCustomPages(): CustomPageEntry[] {
  return useConfigStore((state) => state.config.customPages ?? EMPTY_PAGES);
}

/**
 * Renders a top-level user-created page at /p/:slug. A slug that belongs to a page placed
 * under a section redirects there; an unknown slug shows the in-app 404.
 */
export function CustomPage() {
  const { slug = '' } = useParams();
  const pages = useCustomPages();
  const page = findCustomPage(pages, slug);

  if (!page) {
    const nested = findCustomPageBySlug(pages, slug);
    if (nested?.parent) return <Navigate to={customPagePath(nested)} replace />;
    return <NotFoundPage />;
  }
  return <CustomPageView page={page} variant="standalone" />;
}

/**
 * Child route `/<parent>/:slug` of a built-in section. Renders the custom page placed under
 * `parent` with that slug, or `fallback` when there is none.
 */
export function NestedCustomPage({ parent, fallback }: { parent: CustomPageParent; fallback: ReactNode }) {
  const { slug = '' } = useParams();
  const pages = useCustomPages();
  const page = findCustomPage(pages, slug, parent);
  if (!page) {
    // A page moved to another placement keeps working from its old address.
    const moved = findCustomPageBySlug(pages, slug);
    return moved ? <Navigate to={customPagePath(moved)} replace /> : <>{fallback}</>;
  }
  // VPN shows the page as one of its tabs, so its title is already on screen.
  return <CustomPageView page={page} variant={parent === 'vpn' ? 'tab' : 'standalone'} />;
}

function CustomPageView({ page, variant }: { page: CustomPageEntry; variant: 'standalone' | 'tab' }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const currentPath = customPagePath(page);

  const editButton = (
    <Button size="small" variant="outlined" startIcon={<SettingsIcon />} onClick={() => setEditing(true)}>
      Edit page
    </Button>
  );

  return (
    <Box>
      {variant === 'standalone' ? (
        <PageHeader title={page.title} actions={editButton} />
      ) : (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>{editButton}</Box>
      )}
      {/* key remounts LayoutBuilder per page so its hook state never carries across pages */}
      <LayoutBuilder key={page.id} pageId={customPageId(page.id)}>
        <CustomPageEmptyState />
      </LayoutBuilder>
      <NewPageDialog
        open={editing}
        page={page}
        onClose={() => setEditing(false)}
        // The store already holds the change. flushSync commits it together with the new
        // location, so the old address never renders without its page (no 404/redirect flash).
        onSaved={(saved) => {
          setEditing(false);
          const nextPath = customPagePath(saved);
          if (nextPath !== currentPath) navigate(nextPath, { replace: true, flushSync: true });
        }}
        onDeleted={() => {
          setEditing(false);
          navigate('/dashboard', { replace: true, flushSync: true });
        }}
      />
    </Box>
  );
}

function CustomPageEmptyState() {
  const layoutEditMode = useUiStore((state) => state.layoutEditMode);
  const setLayoutEditMode = useUiStore((state) => state.setLayoutEditMode);
  const commands = usePanelInstanceCommands();
  // Inside a LayoutBuilder this enters edit mode and opens the Add widget gallery in one step.
  const openGallery = commands?.openGallery ?? (() => setLayoutEditMode(true));

  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderStyle: 'dashed' }}>
      <Typography variant="h6" component="h2">
        This page has no widgets yet
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 2 }}>
        Add your own widgets or a copy of any panel, such as Gateways or Interfaces.
      </Typography>
      <Button variant="contained" startIcon={<AddIcon />} onClick={openGallery}>
        Add your first widget
      </Button>
      {layoutEditMode && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
          Edit mode is on. Press Done in the toolbar when you are finished.
        </Typography>
      )}
    </Paper>
  );
}
