import { useParams } from 'react-router-dom';
import { Box, Button, Paper, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { customPageId } from '@/layout/contracts';
import { useConfigStore } from '@/stores/configStore';
import { useUiStore } from '@/stores/uiStore';
import { NotFoundPage } from '@/pages/NotFoundPage';

/** Renders a user-created page at /p/:pageId, or the in-app 404 when the id is unknown. */
export function CustomPage() {
  const { pageId = '' } = useParams();
  const page = useConfigStore((state) => state.config.customPages?.find((p) => p.id === pageId));

  if (!page) return <NotFoundPage />;

  return (
    <Box>
      <PageHeader title={page.title} />
      {/* key remounts LayoutBuilder per page so its hook state never carries across pages */}
      <LayoutBuilder key={page.id} pageId={customPageId(page.id)}>
        <CustomPageEmptyState />
      </LayoutBuilder>
    </Box>
  );
}

function CustomPageEmptyState() {
  const layoutEditMode = useUiStore((state) => state.layoutEditMode);
  const setLayoutEditMode = useUiStore((state) => state.setLayoutEditMode);

  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderStyle: 'dashed' }}>
      <Typography variant="h6" component="h2">
        This page has no panels yet
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: layoutEditMode ? 0 : 2 }}>
        {layoutEditMode
          ? 'Edit mode is on. Add panels to place them on this page.'
          : 'Turn on edit mode, then add panels to build this page.'}
      </Typography>
      {!layoutEditMode && (
        <Button variant="contained" startIcon={<EditIcon />} onClick={() => setLayoutEditMode(true)}>
          Enter edit mode
        </Button>
      )}
    </Paper>
  );
}
