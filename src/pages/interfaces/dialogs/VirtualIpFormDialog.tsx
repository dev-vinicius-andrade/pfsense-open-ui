import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Switch, TextField,
} from '@mui/material';
import { createVirtualIp, updateVirtualIp, type VirtualIp } from '@/api/modules/nat';
import { useInterfaceOptions } from './useInterfaceOptions';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: VirtualIp | null;
}

const MODES: { value: VirtualIp['mode']; label: string }[] = [
  { value: 'ipalias', label: 'IP Alias' },
  { value: 'carp', label: 'CARP' },
  { value: 'proxyarp', label: 'Proxy ARP' },
  { value: 'other', label: 'Other' },
];

function VirtualIpFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { assignedIds, assignedLabels } = useInterfaceOptions(open);
  const [mode, setMode] = useState<VirtualIp['mode']>(initialValues?.mode ?? 'ipalias');
  const [iface, setIface] = useState(initialValues?.interface ?? 'wan');
  const [subnet, setSubnet] = useState(initialValues?.subnet ?? '');
  const [bits, setBits] = useState(String(initialValues?.subnet_bits ?? 32));
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [vhid, setVhid] = useState(initialValues?.vhid !== undefined ? String(initialValues.vhid) : '');
  const [advbase, setAdvbase] = useState(String(initialValues?.advbase ?? 1));
  const [advskew, setAdvskew] = useState(String(initialValues?.advskew ?? 0));
  const [noexpand, setNoexpand] = useState(initialValues?.noexpand ?? false);
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const isCarp = mode === 'carp';
  const bitsNum = Number(bits);
  const subnetError = subnet.trim() ? '' : 'Address is required';
  const bitsError = bits === '' || !Number.isInteger(bitsNum) || bitsNum < 1 || bitsNum > 128 ? 'Prefix must be 1-128' : '';
  const vhidError = isCarp && (vhid === '' || !Number.isInteger(Number(vhid)) || Number(vhid) < 1 || Number(vhid) > 255)
    ? 'VHID must be 1-255' : '';
  const passwordError = isCarp && !isEdit && !password ? 'CARP password is required' : '';

  const mutation = useMutation({
    mutationFn: () => {
      const input = {
        mode, interface: iface, subnet: subnet.trim(), subnet_bits: bitsNum, descr,
        vhid: isCarp ? Number(vhid) : undefined,
        advbase: isCarp ? Number(advbase) : undefined,
        advskew: isCarp ? Number(advskew) : undefined,
        password: password || undefined,
        noexpand,
      };
      return isEdit ? updateVirtualIp(initialValues.id, input) : createVirtualIp(input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['virtual-ips'] });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (subnetError || bitsError || vhidError || passwordError) return;
    mutation.mutate();
  };
  const show = (msg: string) => (submitted && msg) || undefined;
  const ifaceOptions = assignedIds.includes(iface) ? assignedIds : [iface, ...assignedIds];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Virtual IP' : 'Add Virtual IP'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField select label="Type" value={mode} onChange={(e) => setMode(e.target.value as VirtualIp['mode'])}>
            {MODES.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
          </TextField>
          <TextField select label="Interface" value={iface} onChange={(e) => setIface(e.target.value)}>
            {ifaceOptions.map((id) => (
              <MenuItem key={id} value={id}>{assignedLabels[id] ? `${assignedLabels[id]} (${id})` : id}</MenuItem>
            ))}
          </TextField>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Address" value={subnet} onChange={(e) => setSubnet(e.target.value)} sx={{ flex: 1 }}
              placeholder="e.g. 192.168.1.100" error={!!show(subnetError)} helperText={show(subnetError)}
            />
            <TextField
              label="Prefix length" type="number" value={bits} onChange={(e) => setBits(e.target.value)} sx={{ width: 140 }}
              error={!!show(bitsError)} helperText={show(bitsError)}
            />
          </Box>
          {(mode === 'proxyarp' || mode === 'other') && (
            <FormControlLabel
              control={<Switch checked={noexpand} onChange={(e) => setNoexpand(e.target.checked)} />}
              label="Disable expansion of this entry into single addresses on NAT lists"
            />
          )}
          {isCarp && (
            <>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <TextField label="VHID" type="number" value={vhid} onChange={(e) => setVhid(e.target.value)}
                  error={!!show(vhidError)} helperText={show(vhidError)} sx={{ flex: 1 }} />
                <TextField label="Advertising base" type="number" value={advbase} onChange={(e) => setAdvbase(e.target.value)} sx={{ flex: 1 }} />
                <TextField label="Advertising skew" type="number" value={advskew} onChange={(e) => setAdvskew(e.target.value)} sx={{ flex: 1 }} />
              </Box>
              <TextField
                label="CARP password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                error={!!show(passwordError)} helperText={show(passwordError) ?? (isEdit ? 'Leave empty to keep the current password' : undefined)}
              />
            </>
          )}
          <TextField label="Description" value={descr} onChange={(e) => setDescr(e.target.value)} />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Mounted only while open so each opening starts from fresh form state. */
export function VirtualIpFormDialog(props: Props) {
  return props.open ? <VirtualIpFormDialogForm {...props} /> : null;
}
