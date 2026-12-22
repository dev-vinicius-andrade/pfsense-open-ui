import { useEffect, useState, type ChangeEvent } from 'react';
import { Box, Button, FormHelperText, Typography } from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import { useUserFontStore, type UserFontResult } from '@/theme/fonts/userFontStore';
import { ACCEPTED_FONT_EXTENSIONS, MAX_FONT_BYTES } from '@/theme/fonts/validateFontFile';

interface UserFontUploadProps {
  onUploaded: () => void;
  onRemoved: () => void;
}

/** Uploads or removes the user's own font; it is kept in this browser only. */
export function UserFontUpload({ onUploaded, onRemoved }: UserFontUploadProps) {
  const name = useUserFontStore((s) => s.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void useUserFontStore.getState().load();
  }, []);

  const run = async (action: () => Promise<UserFontResult>, onDone: () => void) => {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) onDone();
      else setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again still fires a change.
    event.target.value = '';
    if (file) void run(() => useUserFontStore.getState().upload(file), onUploaded);
  };

  return (
    <Box sx={{ mt: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Button component="label" variant="outlined" size="small" startIcon={<UploadIcon />} disabled={busy}>
          {busy ? 'Working…' : 'Upload font'}
          <input hidden type="file" accept={ACCEPTED_FONT_EXTENSIONS} aria-label="Upload font" onChange={handleFile} />
        </Button>
        <Button
          size="small"
          color="inherit"
          disabled={busy || name === null}
          onClick={() => void run(() => useUserFontStore.getState().remove(), onRemoved)}
        >
          Remove font
        </Button>
      </Box>
      {error && (
        <FormHelperText error role="alert">
          {error}
        </FormHelperText>
      )}
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
        WOFF2, WOFF, TTF or OTF, up to {MAX_FONT_BYTES / 1024 / 1024} MB. Your font is saved in this browser only.
      </Typography>
    </Box>
  );
}
