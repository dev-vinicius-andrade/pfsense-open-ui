import type { ReactNode } from 'react';
import { Box, Card, CardContent, TextField, Button, Typography, Alert, CircularProgress } from '@mui/material';
import SecurityIcon from '@mui/icons-material/Security';
import type { LoginFormSkinProps } from './types';

/** The stock sign-in page background: the app theme's background, form centred. */
export function PlainScene({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
      }}
    >
      {children}
    </Box>
  );
}

/** The stock sign-in card in the app theme. */
export function PlainLoginForm(skin: LoginFormSkinProps) {
  const { text, username, password, onUsernameChange, onPasswordChange, error, loading, canSubmit, onSubmit, preview } = skin;
  return (
    <Card sx={{ maxWidth: 420, width: '100%', mx: 2 }}>
      <CardContent sx={{ p: 4 }}>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <SecurityIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            {text.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {text.subtitle}
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={onSubmit}>
          <TextField
            label={text.usernameLabel}
            fullWidth
            required
            autoFocus={!preview}
            value={username}
            onChange={(e) => onUsernameChange(e.target.value)}
            sx={{ mb: 2 }}
            autoComplete={preview ? 'off' : 'username'}
          />
          <TextField
            label={text.passwordLabel}
            type="password"
            fullWidth
            required
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            sx={{ mb: 3 }}
            autoComplete={preview ? 'off' : 'current-password'}
          />
          <Button type="submit" variant="contained" fullWidth size="large" disabled={!canSubmit}>
            {loading ? <CircularProgress size={24} color="inherit" /> : text.buttonLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
