import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, LinearProgress, Typography,
} from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { installPackage, removePackage, systemQueryKeys } from '@/api/modules/system';

export interface PackageAction {
  kind: 'install' | 'remove';
  name: string;
  version: string;
  /** Installed along with it. */
  deps?: string[];
}

interface Props {
  action: PackageAction;
  onClose: () => void;
  onDone: (message: string) => void;
}

const WORDS = {
  install: { title: 'Install Package', confirm: 'Install', busy: 'Installing...', done: 'was installed' },
  remove: { title: 'Remove Package', confirm: 'Remove', busy: 'Removing...', done: 'was removed' },
};

/** Asks before a package is installed or removed, and stays open until the firewall is done. Mount it per action. */
export function PackageActionDialog({ action, onClose, onDone }: Props) {
  const { kind, name, version, deps = [] } = action;
  const words = WORDS[kind];
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => (kind === 'install' ? installPackage(name) : removePackage(name)),
    onSuccess: () => {
      onDone(`${name} ${words.done}.`);
      onClose();
    },
    // Also after a failure: the firewall may have done it, or part of it.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.packages });
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.availablePackages });
    },
  });
  const close = () => {
    if (!mutation.isPending) onClose();
  };

  return (
    <Dialog open onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>{words.title}</DialogTitle>
      <DialogContent>
        <MutationErrorAlert error={mutation.error} sx={{ mb: 2 }} />
        <DialogContentText>
          {kind === 'install'
            ? `Install "${name}" ${version} on this firewall?`
            : `Remove "${name}" ${version} from this firewall? What it provides stops working.`}
        </DialogContentText>
        {deps.length > 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Also installs: {deps.join(', ')}
          </Typography>
        )}
        {mutation.isPending && (
          <Box sx={{ mt: 2 }} role="status">
            <Typography variant="body2" sx={{ mb: 1 }}>
              {words.busy} This can take several minutes.
            </Typography>
            <LinearProgress aria-label={words.busy} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button
          variant="contained"
          color={kind === 'remove' ? 'error' : 'primary'}
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? words.busy : words.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
