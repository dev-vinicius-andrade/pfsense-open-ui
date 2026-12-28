import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

/** Shown before a change that can lock the user out or interrupt traffic. */
export function RiskDialog({ risks, onConfirm, onCancel }: { risks: string[]; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Dialog open={risks.length > 0} onClose={onCancel}>
      <DialogTitle>You could lose access to the firewall</DialogTitle>
      <DialogContent>
        {risks.map((risk) => <DialogContentText key={risk} sx={{ mb: 1 }}>{risk}</DialogContentText>)}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} autoFocus>Cancel</Button>
        <Button color="error" variant="contained" onClick={onConfirm}>Save anyway</Button>
      </DialogActions>
    </Dialog>
  );
}
