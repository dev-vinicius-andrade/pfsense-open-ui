import { Box, Button, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { ListSection } from '@/components/shared/ListSection';
import {
  ACCESS_LIST_ACTIONS, deleteAccessList, fetchAccessLists, gapQueryKeys, saveAccessList,
  type AccessList, type AccessListInput, type AccessListNetwork,
} from '@/api/modules/gaps';

const BLANK_NETWORK: AccessListNetwork = { network: '', mask: 24, description: '' };

function Networks({ value, onChange }: { value: AccessListNetwork[]; onChange: (next: AccessListNetwork[]) => void }) {
  const set = (index: number, patch: Partial<AccessListNetwork>) =>
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="subtitle2">Networks</Typography>
      {value.map((row, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <TextField label="Network" required value={row.network} onChange={(e) => set(i, { network: e.target.value })} />
          <TextField
            label="Mask"
            type="number"
            required
            sx={{ width: 90 }}
            slotProps={{ htmlInput: { min: 0, max: 128 } }}
            value={row.mask}
            onChange={(e) => set(i, { mask: Number(e.target.value) })}
          />
          <TextField
            label="Note"
            sx={{ flexGrow: 1 }}
            value={row.description}
            onChange={(e) => set(i, { description: e.target.value })}
          />
          <IconButton aria-label="Remove network" disabled={value.length === 1} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      <Button startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => onChange([...value, BLANK_NETWORK])}>
        Add Network
      </Button>
    </Box>
  );
}

/** Services > DNS Resolver > Access Lists: who may ask the resolver. */
export function DnsAccessLists({ onChanged }: { onChanged: () => void }) {
  return (
    <ListSection<AccessList, AccessListInput>
      title="Access Lists"
      noun="Access List"
      queryKey={gapQueryKeys.accessLists}
      fetch={fetchAccessLists}
      emptyMessage="No access lists configured."
      save={saveAccessList}
      remove={deleteAccessList}
      blank={{ name: '', action: 'allow', description: '', networks: [BLANK_NETWORK] }}
      columns={[
        ['Name', (a) => a.name],
        ['Action', (a) => a.action],
        ['Networks', (a) => a.networks.map((n) => `${n.network}/${n.mask}`).join(', ')],
        ['Description', (a) => a.description || '-'],
      ]}
      form={(value, onChange) => (
        <>
          <TextField label="Access List Name" required value={value.name} onChange={(e) => onChange('name', e.target.value)} />
          <TextField select label="Action" value={value.action} onChange={(e) => onChange('action', e.target.value)}>
            {ACCESS_LIST_ACTIONS.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
          </TextField>
          <TextField label="Description" value={value.description} onChange={(e) => onChange('description', e.target.value)} />
          <Networks value={value.networks} onChange={(next) => onChange('networks', next)} />
        </>
      )}
      onChanged={onChanged}
    />
  );
}
