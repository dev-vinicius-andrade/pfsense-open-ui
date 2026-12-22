import { Alert, CircularProgress, TextField } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import type { LoginFormSkinProps } from './types';

function sxList(sx: SxProps<Theme> | undefined) {
  if (sx === undefined) return [];
  return Array.isArray(sx) ? sx : [sx];
}

/** Username and password fields with the stock behaviour (labels, autofill hints, focus); `sx` styles both. */
export function SceneFields({ skin, sx }: { skin: LoginFormSkinProps; sx?: SxProps<Theme> }) {
  const { text, username, password, onUsernameChange, onPasswordChange, preview } = skin;
  return (
    <>
      <TextField
        label={text.usernameLabel}
        fullWidth
        required
        autoFocus={!preview}
        value={username}
        onChange={(e) => onUsernameChange(e.target.value)}
        sx={[{ mb: 2 }, ...sxList(sx)]}
        autoComplete={preview ? 'off' : 'username'}
      />
      <TextField
        label={text.passwordLabel}
        type="password"
        fullWidth
        required
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        sx={[{ mb: 3 }, ...sxList(sx)]}
        autoComplete={preview ? 'off' : 'current-password'}
      />
    </>
  );
}

/** The sign-in error on a solid red box: readable on any scene. */
export function SceneError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert severity="error" variant="filled" sx={{ mb: 2, bgcolor: '#8c1d18', color: '#fff' }}>
      {error}
    </Alert>
  );
}

/** Button content: the label, or a spinner while signing in. */
export function SubmitContent({ loading, label }: { loading: boolean; label: string }) {
  return loading ? <CircularProgress size={24} color="inherit" /> : <>{label}</>;
}
