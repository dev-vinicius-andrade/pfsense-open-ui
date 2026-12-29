import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';

interface Props {
  title: string;
  message: string;
  /** What has to be typed before the button works. */
  phrase: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** For the actions that cannot be taken back. Mount it only while it is open, so the typed text starts empty. */
export function TypedConfirmDialog({ title, message, phrase, confirmLabel, onConfirm, onCancel }: Props) {
  const [typed, setTyped] = useState('');
  return (
    <Dialog open onClose={onCancel}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{message}</DialogContentText>
        <TextField
          fullWidth
          size="small"
          autoFocus
          autoComplete="off"
          label={`Type ${phrase} to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button color="error" variant="contained" disabled={typed !== phrase} onClick={onConfirm}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  );
}
