import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { Schedule, ScheduleInput } from '@/api/modules/firewall';
import { WEEKDAY_LABELS, formatDates, isValidHourRange, parseDates } from './scheduleFormat';

const NAME_RE = /^[A-Za-z0-9_]+$/;

interface RangeDraft {
  weekdays: number[];
  dates: string;
  start: string;
  end: string;
  description: string;
}

const blankRange = (): RangeDraft => ({ weekdays: [], dates: '', start: '00:00', end: '23:59', description: '' });

interface Props {
  open: boolean;
  schedule: Schedule | null;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (input: ScheduleInput) => void;
}

export function ScheduleFormDialog({ open, schedule, saving, error, onClose, onSubmit }: Props) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      {open && <ScheduleForm key={schedule?.id ?? 'new'} schedule={schedule} saving={saving} error={error} onClose={onClose} onSubmit={onSubmit} />}
    </Dialog>
  );
}

function ScheduleForm({ schedule, saving, error, onClose, onSubmit }: Omit<Props, 'open'>) {
  const [name, setName] = useState(schedule?.name ?? '');
  const [description, setDescription] = useState(schedule?.description ?? '');
  const [ranges, setRanges] = useState<RangeDraft[]>(
    schedule && schedule.timerange.length > 0
      ? schedule.timerange.map((r) => {
          const [start = '00:00', end = '23:59'] = r.hour.split('-');
          return {
            weekdays: r.weekdays,
            dates: formatDates(r.months, r.days),
            start: start.padStart(5, '0'),
            end: end.padStart(5, '0'),
            description: r.description,
          };
        })
      : [blankRange()],
  );
  const [touched, setTouched] = useState(false);

  const nameError = !NAME_RE.test(name) ? 'Letters, numbers and underscores only' : undefined;

  const rangeError = (r: RangeDraft): string | undefined => {
    if (!isValidHourRange(`${r.start}-${r.end}`)) return 'Enter a start and end time';
    if (r.weekdays.length === 0 && !r.dates.trim()) return 'Pick weekdays or enter specific dates';
    // pfSense stores a range as either weekdays or dates; the API silently drops the dates otherwise.
    if (r.weekdays.length > 0 && r.dates.trim()) return 'Use weekdays or specific dates in one range, not both. Add another time range.';
    const parsed = parseDates(r.dates);
    if ('error' in parsed) return parsed.error;
    return undefined;
  };
  const patchRange = (i: number, patch: Partial<RangeDraft>) =>
    setRanges((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const submit = () => {
    setTouched(true);
    if (nameError || ranges.length === 0 || ranges.some(rangeError)) return;
    onSubmit({
      name,
      description,
      timerange: ranges.map((r) => {
        const parsed = parseDates(r.dates) as { months: number[]; days: number[] };
        return {
          weekdays: [...r.weekdays].sort((a, b) => a - b),
          months: parsed.months,
          days: parsed.days,
          hour: `${r.start}-${r.end}`,
          description: r.description,
        };
      }),
    });
  };

  return (
    <>
      <DialogTitle>{schedule ? `Edit schedule ${schedule.name}` : 'Add schedule'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={touched && !!nameError}
            helperText={touched ? nameError : undefined}
            required
            fullWidth
            size="small"
          />
          <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth size="small" />
          <Typography variant="subtitle2">Time ranges</Typography>
          {ranges.map((r, i) => {
            const err = touched ? rangeError(r) : undefined;
            return (
              <Paper key={i} variant="outlined" sx={{ p: 1.5 }}>
                <Stack spacing={1.5}>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Weekdays
                    </Typography>
                    <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                      {WEEKDAY_LABELS.map((label, d) => {
                        const day = d + 1;
                        const on = r.weekdays.includes(day);
                        return (
                          <Chip
                            key={label}
                            label={label}
                            size="small"
                            color={on ? 'primary' : 'default'}
                            variant={on ? 'filled' : 'outlined'}
                            onClick={() =>
                              patchRange(i, { weekdays: on ? r.weekdays.filter((x) => x !== day) : [...r.weekdays, day] })
                            }
                          />
                        );
                      })}
                    </Stack>
                  </Box>
                  <TextField
                    label="Specific dates (M/D, comma separated)"
                    placeholder="12/25, 1/1"
                    value={r.dates}
                    onChange={(e) => patchRange(i, { dates: e.target.value })}
                    size="small"
                    fullWidth
                  />
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <TextField
                      label="Start"
                      type="time"
                      value={r.start}
                      onChange={(e) => patchRange(i, { start: e.target.value })}
                      size="small"
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                    <TextField
                      label="End"
                      type="time"
                      value={r.end}
                      onChange={(e) => patchRange(i, { end: e.target.value })}
                      size="small"
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                    <TextField
                      label="Range description"
                      value={r.description}
                      onChange={(e) => patchRange(i, { description: e.target.value })}
                      size="small"
                      sx={{ flex: 1 }}
                    />
                    <IconButton
                      aria-label={`Remove time range ${i + 1}`}
                      onClick={() => setRanges((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : [blankRange()]))}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                  {err && (
                    <Typography variant="caption" color="error">
                      {err}
                    </Typography>
                  )}
                </Stack>
              </Paper>
            );
          })}
          <Box>
            <Button size="small" startIcon={<AddIcon />} onClick={() => setRanges((prev) => [...prev, blankRange()])}>
              Add time range
            </Button>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </>
  );
}
