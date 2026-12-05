import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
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
import type { CustomPage } from '@/config/schema';
import { validateCustomPage, type CustomPageDraft } from './validateCustomPage';

const ICON_NAMES = Object.keys(ICON_REGISTRY);
const DEFAULT_ICON = 'Dashboard';
const EMPTY_DRAFT: CustomPageDraft = { id: '', title: '', icon: DEFAULT_ICON };

interface NewPageDialogProps {
  open: boolean;
  /** When set, the dialog renames this page (id is read-only) instead of creating one. */
  page?: CustomPage;
  onClose: () => void;
  /** Called with the saved page after it is written to the store. */
  onSaved: (page: CustomPage) => void;
}

export function NewPageDialog({ open, page, onClose, onSaved }: NewPageDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="custom-page-dialog-title">
      <CustomPageForm page={page} onCancel={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

interface CustomPageFormProps {
  page?: CustomPage;
  onCancel: () => void;
  onSaved: (page: CustomPage) => void;
}

function CustomPageForm({ page, onCancel, onSaved }: CustomPageFormProps) {
  const isEditing = page !== undefined;
  const [draft, setDraft] = useState<CustomPageDraft>(() => page ?? EMPTY_DRAFT);
  const [submitted, setSubmitted] = useState(false);
  const pages = useConfigStore((state) => state.config.customPages);
  const addCustomPage = useConfigStore((state) => state.addCustomPage);
  const updateCustomPage = useConfigStore((state) => state.updateCustomPage);

  const takenIds = (pages ?? []).map((p) => p.id).filter((id) => id !== page?.id);
  const result = validateCustomPage(draft, takenIds);
  const errors = submitted && !result.ok ? result.errors : {};

  const setField =
    (field: keyof CustomPageDraft) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!result.ok) return;
    if (isEditing) {
      updateCustomPage(result.page.id, { title: result.page.title, icon: result.page.icon });
    } else {
      addCustomPage(result.page);
    }
    onSaved(result.page);
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <DialogTitle id="custom-page-dialog-title">{isEditing ? 'Rename page' : 'New page'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Title"
            value={draft.title}
            onChange={setField('title')}
            error={Boolean(errors.title)}
            helperText={errors.title}
            autoFocus
            required
            fullWidth
          />
          <TextField
            label="Id"
            value={draft.id}
            onChange={setField('id')}
            disabled={isEditing}
            error={Boolean(errors.id)}
            helperText={errors.id ?? `Address: /p/${draft.id.trim() || '<id>'}`}
            required
            fullWidth
          />
          <TextField
            select
            label="Icon"
            value={draft.icon}
            onChange={setField('icon')}
            error={Boolean(errors.icon)}
            helperText={errors.icon}
            fullWidth
          >
            {ICON_NAMES.map((name) => (
              <MenuItem key={name} value={name}>
                <IconOption name={name} />
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained">
          {isEditing ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Box>
  );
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
