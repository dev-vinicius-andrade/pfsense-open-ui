import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, MenuItem, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { fetchRoutingGateways, routingQueryKeys, type IpFamily } from '@/api/modules/routing';
import { GatewayFormDialog } from '@/pages/system/routing/GatewayFormDialog';

interface Props {
  label: string;
  value: string;
  onChange: (name: string) => void;
  family: IpFamily;
  /** The interface the gateway belongs to; undefined while it is not assigned yet. */
  interfaceId?: string;
  /** A gateway can only be added once the interface has a saved address of this family. */
  canAdd: boolean;
}

/** The upstream gateway of an interface, with pfSense's "add a new gateway". */
export function GatewayPicker({ label, value, onChange, family, interfaceId, canAdd }: Props) {
  const [adding, setAdding] = useState(false);
  const { data: gateways = [] } = useQuery({ queryKey: routingQueryKeys.gateways, queryFn: fetchRoutingGateways });
  const names = gateways.filter((g) => g.interface === interfaceId && g.ipprotocol === family).map((g) => g.name);
  if (value && !names.includes(value)) names.unshift(value);

  return (
    <Box>
      <TextField
        select label={label} fullWidth value={value} onChange={(e) => onChange(e.target.value)}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        helperText="Only for a WAN-type interface; leave at None for a LAN"
      >
        <MenuItem value="">None</MenuItem>
        {names.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
      </TextField>
      <Button size="small" startIcon={<AddIcon />} disabled={!canAdd} onClick={() => setAdding(true)}>
        Add new gateway
      </Button>
      <GatewayFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        initialValues={null}
        defaults={{ interface: interfaceId ?? '', ipprotocol: family }}
        onSaved={onChange}
      />
    </Box>
  );
}
