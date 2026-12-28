import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Tooltip } from '@mui/material';
import AltRouteIcon from '@mui/icons-material/AltRoute';
import { ListSection } from '@/components/shared/ListSection';
import {
  deleteHostAlias, fetchHostAliases, saveHostAlias, type AliasOwner, type HostAlias, type HostAliasInput,
} from '@/api/modules/gaps';
import { servicesQueryKeys } from '@/api/modules/services';

interface Props {
  owner: AliasOwner;
  override: { id: number; host: string; domain: string };
  onChanged: () => void;
}

/** The "additional names for this host" of a host override, as a button and a dialog. */
export function HostAliasesButton({ owner, override, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const listKey = owner === 'dns_resolver' ? servicesQueryKeys.dnsHostOverrides : servicesQueryKeys.dnsForwarderHostOverrides;
  const name = [override.host, override.domain].filter(Boolean).join('.');

  return (
    <>
      <Tooltip title="Aliases">
        <IconButton size="small" aria-label="Host aliases" onClick={() => setOpen(true)}>
          <AltRouteIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Additional names for {name}</DialogTitle>
        <DialogContent>
          {open && (
            <ListSection<HostAlias, HostAliasInput>
              title="Aliases"
              noun="Alias"
              queryKey={[...listKey, 'aliases', String(override.id)]}
              fetch={() => fetchHostAliases(owner, override.id)}
              emptyMessage="No aliases."
              save={(input, current) => saveHostAlias(owner, override.id, input, current)}
              remove={(alias) => deleteHostAlias(owner, override.id, alias)}
              blank={{ host: '', domain: override.domain, description: '' }}
              columns={[
                ['Host', (a) => a.host],
                ['Domain', (a) => a.domain],
                ['Description', (a) => a.description || '-'],
              ]}
              form={(value, onChange) => (
                <>
                  <TextField label="Alias Host" value={value.host} onChange={(e) => onChange('host', e.target.value)} />
                  <TextField label="Alias Domain" required value={value.domain} onChange={(e) => onChange('domain', e.target.value)} />
                  <TextField label="Description" value={value.description} onChange={(e) => onChange('description', e.target.value)} />
                </>
              )}
              onChanged={() => {
                onChanged();
                void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
              }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
