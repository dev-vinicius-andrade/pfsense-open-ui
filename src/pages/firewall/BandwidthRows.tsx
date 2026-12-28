import { Box, Button, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { LimiterBandwidth } from '@/api/modules/shaper';

/** The bandwidth of a limiter: one amount, or several that take over on a schedule. */
export function BandwidthRows({ value, onChange, schedules }: {
  value: LimiterBandwidth[]; onChange: (rows: LimiterBandwidth[]) => void; schedules: string[];
}) {
  const set = (index: number, patch: Partial<LimiterBandwidth>) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="subtitle2">Bandwidth</Typography>
      {value.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1 }}>
          <TextField size="small" label="Amount" value={row.bw || ''} onChange={(e) => set(index, { bw: Number(e.target.value.replace(/\D/g, '')) })} />
          <TextField size="small" select label="Unit" value={row.bwscale} onChange={(e) => set(index, { bwscale: e.target.value as LimiterBandwidth['bwscale'] })} sx={{ minWidth: 90 }}>
            {['b', 'Kb', 'Mb'].map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Schedule" value={row.bwsched || 'none'} onChange={(e) => set(index, { bwsched: e.target.value })} sx={{ minWidth: 130, flex: 1 }}>
            {['none', ...schedules].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </TextField>
          <IconButton size="small" aria-label={`Remove bandwidth ${index + 1}`} disabled={value.length === 1} onClick={() => onChange(value.filter((_, i) => i !== index))}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      <Button size="small" startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => onChange([...value, { bw: 1, bwscale: 'Mb', bwsched: 'none' }])}>
        Add bandwidth for a schedule
      </Button>
    </Box>
  );
}
