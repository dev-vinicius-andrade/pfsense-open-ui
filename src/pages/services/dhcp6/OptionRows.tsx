import { Box, Button, IconButton, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { Dhcp6Option, Dhcp6Values } from '@/api/modules/dhcp6';

export function OptionRows({ values, onChange }: { values: Dhcp6Values; onChange: (key: string, value: unknown) => void }) {
  const rows = (values.numberoptions as Dhcp6Option[] | undefined) ?? [];
  const set = (next: Dhcp6Option[]) => onChange('numberoptions', next);
  const edit = (i: number, patch: Partial<Dhcp6Option>) => set(rows.map((r, at) => (at === i ? { ...r, ...patch } : r)));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="subtitle1">Additional BOOTP/DHCP Options</Typography>
      {rows.map((row, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 1 }}>
          <TextField label="Number" value={row.number} onChange={(e) => edit(i, { number: e.target.value })} sx={{ width: 120 }} />
          <TextField label="Value" value={row.value} onChange={(e) => edit(i, { value: e.target.value })} sx={{ flex: 1 }} />
          <IconButton aria-label="Delete option" onClick={() => set(rows.filter((_, at) => at !== i))}><DeleteIcon /></IconButton>
        </Box>
      ))}
      <Box>
        <Button startIcon={<AddIcon />} onClick={() => set([...rows, { number: '', value: '' }])}>Add Option</Button>
      </Box>
    </Box>
  );
}
