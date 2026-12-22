import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useHref } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { ICON_REGISTRY } from '@/components/layout/iconRegistry';
import type { CustomPage, CustomPageParent } from '@/config/schema';
import { validateCustomPage, type CustomPageDraft } from './validateCustomPage';
import {
  CUSTOM_PAGE_PARENTS,
  CUSTOM_PAGE_PARENT_LABELS,
  customPagePath,
  effectiveSlug,
  suggestSlug,
  uniquePageId,
} from './customPageRoutes';

const ICON_NAMES = Object.keys(ICON_REGISTRY);
const DEFAULT_ICON = 'Dashboard';
const EMPTY_DRAFT: CustomPageDraft = { title: '', slug: '', icon: DEFAULT_ICON, parent: '' };
const EMPTY_PAGES: CustomPage[] = [];

const PARENT_HINTS: Record<CustomPageParent, string> = {
  vpn: 'Shown as an extra tab after the VPN tabs.',
  firewall: 'Served as a Firewall sub-page.',
};
const TOP_LEVEL_HINT = 'Listed under My Pages. NAT, Services, Monitoring and other sections cannot hold custom pages yet.';

interface NewPageDialogProps {
  open: boolean;
  /** When set, the dialog edits this page (title, URL, placement, icon) instead of creating one. */
  page?: CustomPage;
  onClose: () => void;
  /** Called with the saved page after it is written to the store. */
  onSaved: (page: CustomPage) => void;
  /** Called after the edited page was deleted. */
  onDeleted?: (page: CustomPage) => void;
}

export function NewPageDialog({ open, page, onClose, onSaved, onDeleted }: NewPageDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="custom-page-dialog-title">
      {/* key resets the form each time the dialog targets another page */}
      <CustomPageForm key={page?.id ?? 'new'} page={page} onCancel={onClose} onSaved={onSaved} onDeleted={onDeleted} />
    </Dialog>
  );
}

interface CustomPageFormProps {
  page?: CustomPage;
  onCancel: () => void;
  onSaved: (page: CustomPage) => void;
  onDeleted?: (page: CustomPage) => void;
}

function toDraft(page: CustomPage): CustomPageDraft {
  return { title: page.title, slug: effectiveSlug(page), icon: page.icon, parent: page.parent ?? '' };
}

function CustomPageForm({ page, onCancel, onSaved, onDeleted }: CustomPageFormProps) {
  const isEditing = page !== undefined;
  const [draft, setDraft] = useState<CustomPageDraft>(() => (page ? toDraft(page) : EMPTY_DRAFT));
  // While creating, the URL follows the title until the user edits it.
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [submitted, setSubmitted] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const pages = useConfigStore((state) => state.config.customPages ?? EMPTY_PAGES);
  const addCustomPage = useConfigStore((state) => state.addCustomPage);
  const updateCustomPage = useConfigStore((state) => state.updateCustomPage);
  const removeCustomPage = useConfigStore((state) => state.removeCustomPage);

  const others = pages.filter((p) => p.id !== page?.id);
  const takenSlugs = others.map(effectiveSlug);
  const slug = slugTouched ? draft.slug : draft.title.trim() ? suggestSlug(draft.title, takenSlugs) : '';
  const result = validateCustomPage({ ...draft, slug }, takenSlugs, page ? effectiveSlug(page) : undefined);
  const errors = !result.ok ? result.errors : {};
  // Title/icon errors wait for a submit; URL errors show live once there is something to check.
  const slugError = errors.slug && (submitted || slug !== '') ? errors.slug : undefined;
  const titleError = submitted ? errors.title : undefined;

  const previewHref = useHref(customPagePath({ id: slug || '<url>', slug: slug || '<url>', parent: draft.parent || undefined }));

  const setField =
    (field: keyof CustomPageDraft) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft((current) => ({ ...current, [field]: event.target.value }));

  const handleSlugChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setSlugTouched(true);
    setDraft((current) => ({ ...current, slug: event.target.value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!result.ok) return;
    const { title, icon, parent } = result.page;
    if (page) {
      updateCustomPage(page.id, { title, icon, slug: result.page.slug, parent });
      onSaved({ ...page, title, icon, slug: result.page.slug, ...(parent ? { parent } : { parent: undefined }) });
      return;
    }
    const created: CustomPage = {
      id: uniquePageId(result.page.slug, pages.map((p) => p.id)),
      title,
      icon,
      slug: result.page.slug,
      ...(parent ? { parent } : {}),
    };
    addCustomPage(created);
    onSaved(created);
  };

  const handleDelete = () => {
    if (!page) return;
    removeCustomPage(page.id);
    onDeleted?.(page);
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <DialogTitle id="custom-page-dialog-title">{isEditing ? 'Edit page' : 'New page'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Title"
            value={draft.title}
            onChange={setField('title')}
            error={Boolean(titleError)}
            helperText={titleError}
            autoFocus
            required
            fullWidth
          />
          <TextField
            label="URL"
            value={slug}
            onChange={handleSlugChange}
            error={Boolean(slugError)}
            helperText={slugError ?? `Address: ${displayHref(previewHref)}`}
            required
            fullWidth
            slotProps={{ htmlInput: { autoCapitalize: 'none', spellCheck: false } }}
          />
          <TextField
            select
            label="Place under"
            value={draft.parent}
            onChange={setField('parent')}
            helperText={draft.parent ? PARENT_HINTS[draft.parent] : TOP_LEVEL_HINT}
            fullWidth
            // '' (top level) is a real choice: show its label instead of an empty field
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          >
            <MenuItem value="">Top level (My Pages)</MenuItem>
            {CUSTOM_PAGE_PARENTS.map((parent) => (
              <MenuItem key={parent} value={parent}>
                {CUSTOM_PAGE_PARENT_LABELS[parent]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Icon"
            value={draft.icon}
            onChange={setField('icon')}
            error={Boolean(submitted && errors.icon)}
            helperText={submitted ? errors.icon : undefined}
            fullWidth
          >
            {ICON_NAMES.map((name) => (
              <MenuItem key={name} value={name}>
                <IconOption name={name} />
              </MenuItem>
            ))}
          </TextField>
          {confirmingDelete && page && (
            <Alert
              severity="warning"
              action={
                <Stack direction="row" spacing={1}>
                  <Button color="inherit" size="small" onClick={() => setConfirmingDelete(false)}>
                    Keep
                  </Button>
                  <Button color="error" size="small" variant="contained" onClick={handleDelete} sx={{ whiteSpace: 'nowrap' }}>
                    Delete page
                  </Button>
                </Stack>
              }
            >
              Delete &quot;{page.title}&quot; and its layout? This cannot be undone.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {isEditing && (
          <Button color="error" onClick={() => setConfirmingDelete(true)} disabled={confirmingDelete} sx={{ mr: 'auto' }}>
            Delete
          </Button>
        )}
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained">
          {isEditing ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Box>
  );
}

/** Shows an href as the address bar would: path plus hash, without the origin. */
function displayHref(href: string): string {
  try {
    const url = new URL(href, window.location.href);
    return decodeURI(`${url.pathname}${url.hash}`);
  } catch {
    return href;
  }
}

function IconOption({ name }: { name: string }) {
  const Icon = ICON_REGISTRY[name];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Icon fontSize="small" aria-hidden />
      {name}
    </Box>
  );
}
