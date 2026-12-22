import { useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Box, Button, FormHelperText, TextField, Typography } from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import { loginImageSchema } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { safeLoginImage } from '@/scenes/login/image/safeLoginImage';
import { ACCEPTED_IMAGE_TYPES, prepareImage } from '@/scenes/login/image/prepareImage';

const TITLE = 'Sign-in picture';
const ADDRESS_ERROR = 'Enter an https:// address or a /path on this server, without spaces or quotes.';
const STORAGE_ERROR = 'Your browser has no room left to save this picture. Try a smaller one, or use an address.';

const isDataUrl = (value: string | undefined) => value?.startsWith('data:') ?? false;

/** Small 16:9 preview of the current picture, or a note when there is none or it does not load. */
function Thumbnail({ src }: { src: string | undefined }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = src !== undefined && failedSrc === src;

  return (
    <Box
      sx={{
        width: 192,
        height: 108,
        flexShrink: 0,
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'action.hover',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        p: src && !failed ? 0 : 1,
      }}
    >
      {src && !failed ? (
        <Box
          component="img"
          src={src}
          alt="Current sign-in picture"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Typography variant="caption" color="text.secondary">
          {failed ? 'This picture could not be loaded' : 'No picture'}
        </Typography>
      )}
    </Box>
  );
}

/**
 * UI Preferences > Branding & login, `image` scene: the picture behind the sign-in form
 * (`login.image`), uploaded (scaled down and stored as a data URL) or given as an address.
 */
export function ImageControl() {
  const image = useConfigStore((s) => s.config.login?.image);
  const adminImage = useConfigStore((s) => s.baseConfig?.login?.image);
  const updateLogin = useConfigStore((s) => s.updateLogin);

  /** Text typed in the address field; null while the field just shows the saved address. */
  const [draft, setDraft] = useState<string | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const current = safeLoginImage(image);
  const addressValue = draft ?? (current && !isDataUrl(current) ? current : '');

  /** Saves `next`; when the browser cannot store it, puts the old value back and says so. */
  const save = (next: string | undefined): boolean => {
    const previous = useConfigStore.getState().config.login?.image;
    try {
      updateLogin({ image: next });
    } catch {
      try {
        updateLogin({ image: previous });
      } catch {
        // Storage refuses even the old value; the in-memory value is still restored.
      }
      setUploadError(STORAGE_ERROR);
      return false;
    }
    setDraft(null);
    setAddressError(null);
    setUploadError(null);
    return true;
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still fires a change.
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setUploadError(null);
    try {
      const result = await prepareImage(file);
      if (result.ok) save(result.dataUrl);
      else setUploadError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const commitAddress = () => {
    if (draft === null) return;
    const value = draft.trim();
    if (value === '') {
      setDraft(null);
      setAddressError(null);
      return;
    }
    if (loginImageSchema.safeParse(value).success) save(value);
    else setAddressError(ADDRESS_ERROR);
  };

  const handleAddressKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitAddress();
    }
  };

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Typography variant="h6">{TITLE}</Typography>
          <Button size="small" onClick={() => save(adminImage)} disabled={image === adminImage} aria-label={`Reset to default: ${TITLE}`}>
            Reset to default
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          Your own picture, covering the sign-in screen behind the form.
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap', mb: 2 }}>
        <Thumbnail key={current ?? 'none'} src={current} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
          <Button component="label" variant="outlined" size="small" startIcon={<UploadIcon />} disabled={busy}>
            {busy ? 'Preparing picture…' : 'Upload picture'}
            <input
              hidden
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              aria-label="Upload picture"
              onChange={(e) => void handleFile(e)}
            />
          </Button>
          <Button size="small" color="inherit" onClick={() => save(undefined)} disabled={image === undefined || busy}>
            Remove picture
          </Button>
          <Typography variant="caption" color="text.secondary">
            PNG, JPEG, WebP or GIF. Large pictures are made smaller before saving.
          </Typography>
        </Box>
      </Box>
      {uploadError && (
        <FormHelperText error role="alert" sx={{ mt: -1, mb: 2 }}>
          {uploadError}
        </FormHelperText>
      )}

      <TextField
        fullWidth
        size="small"
        label="Or use an address"
        placeholder="https://example.com/picture.jpg or /images/picture.jpg"
        value={addressValue}
        onChange={(e) => {
          setDraft(e.target.value);
          setAddressError(null);
        }}
        onBlur={commitAddress}
        onKeyDown={handleAddressKey}
        error={addressError !== null}
        helperText={addressError ?? 'An https:// address or a /path on this server. Press Enter to use it.'}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ mb: 1 }}
      />
      <Typography variant="caption" color="text.secondary" component="p">
        The picture is saved in this browser only. To show it on every browser, an admin can put its address in
        config.toml: <code>[login] image = &quot;https://…&quot;</code>
      </Typography>
    </Box>
  );
}
