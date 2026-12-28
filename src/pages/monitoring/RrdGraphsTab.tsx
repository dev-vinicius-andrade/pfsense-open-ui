/** Status > Monitoring: the RRD history. */
import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, TextField, Typography, useTheme } from '@mui/material';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { readOpenUi, writeOpenUi } from '@/api/modules/openui';
import type { GraphState, GraphView } from '@/api/modules/openuiSystem';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import { chartRows, formatValue, seriesKey, seriesUnit, summarize, withTotals } from './rrdData';

const KEY = ['monitoring', 'rrd'];
const PERIODS = [['-1h', '1 hour'], ['-8h', '8 hours'], ['-1d', '1 day'], ['-2d', '2 days'], ['-1w', '1 week'], ['-1m', '1 month'], ['-3m', '3 months'], ['-1y', '1 year'], ['-4y', '4 years'], ['custom', 'Custom']];
const RESOLUTIONS = [['60', '1 minute'], ['300', '5 minutes'], ['3600', '1 hour'], ['86400', '1 day']];
const COLORS = ['#4e9af1', '#f2994a', '#27ae60', '#eb5757', '#9b51e0', '#2d9cdb', '#f2c94c', '#828282', '#ff7eb6', '#00bfa5'];

interface Props {
  showSummary: boolean;
  invert: boolean;
  refreshSeconds: number;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (v: string) => void }) {
  return (
    <TextField select size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 160 }}>
      {options.map(([v, text]) => <MenuItem key={v} value={v}>{text}</MenuItem>)}
    </TextField>
  );
}

function Graphs({ state, showSummary, invert, refreshSeconds }: Props & { state: GraphState }) {
  const queryClient = useQueryClient();
  const theme = useTheme();
  const known = (name: string) => (state.databases.includes(name) ? name : '');
  const [view, setView] = useState<GraphView>(() => ({
    ...state.default_view,
    left: known(state.default_view.left) || (state.databases[0] ?? ''),
    right: known(state.default_view.right),
  }));
  const [range, setRange] = useState({ start: '', end: '' });
  const [inverted, setInverted] = useState(invert);
  const [title, setTitle] = useState('');
  const [resetting, setResetting] = useState(false);

  const custom = view.period === 'custom';
  const seconds = (text: string) => Math.floor(new Date(text).getTime() / 1000);
  const ready = (view.left !== '' || view.right !== '') && (!custom || (range.start !== '' && range.end !== ''));
  const graph = useQuery({
    queryKey: [...KEY, view, custom ? range : null],
    queryFn: () => writeOpenUi<GraphState>('status/graphs', {
      action: 'fetch', ...view, ...(custom ? { start: seconds(range.start), end: seconds(range.end) } : {}),
    }),
    enabled: ready,
    placeholderData: keepPreviousData,
    refetchInterval: refreshSeconds > 0 ? refreshSeconds * 1000 : false,
  });
  const change = useMutation({
    mutationFn: (input: Record<string, unknown>) => writeOpenUi<GraphState>('status/graphs', input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
  });

  const series = withTotals(graph.data?.graph?.series ?? []);
  const rows = chartRows(series, inverted);
  const set = (part: Partial<GraphView>) => setView({ ...view, ...part });
  const databases = [['', 'None'], ...state.databases.map((d) => [d, d])];
  const saveInput = { ...view, period: custom ? '-1d' : view.period };
  const stamp = (t: number) => new Date(t).toLocaleString();

  return (
    <>
      {!state.enabled && <Alert severity="warning" sx={{ mb: 1 }}>Graphing is disabled, so no new data is recorded.</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1, pt: 1 }}>
        {state.views.length > 0 && (
          <Select
            label="Saved view"
            value=""
            options={state.views.map((v) => [v.title, v.title])}
            onChange={(name) => {
              const found = state.views.find((v) => v.title === name);
              if (!found) return;
              setTitle(found.title);
              setView({ left: known(found.left), right: known(found.right), period: found.period, resolution: found.resolution });
            }}
          />
        )}
        <Select label="Left axis" value={view.left} options={databases} onChange={(left) => set({ left })} />
        <Select label="Right axis" value={view.right} options={databases} onChange={(right) => set({ right })} />
        <Select label="Time period" value={view.period} options={PERIODS} onChange={(period) => set({ period })} />
        {custom ? (['start', 'end'] as const).map((edge) => (
          <TextField
            key={edge}
            size="small"
            type="datetime-local"
            label={edge === 'start' ? 'Start' : 'End'}
            value={range[edge]}
            onChange={(e) => setRange({ ...range, [edge]: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )) : <Select label="Resolution" value={view.resolution} options={RESOLUTIONS} onChange={(resolution) => set({ resolution })} />}
        <FormControlLabel label="Draw outbound downwards" control={<Checkbox checked={inverted} onChange={(e) => setInverted(e.target.checked)} />} />
      </Box>

      <MutationErrorAlert error={graph.error ?? change.error} sx={{ mb: 1 }} />
      <Paper sx={{ p: 1, mb: 2, height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
            <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} tickFormatter={stamp} minTickGap={80} stroke={theme.palette.text.secondary} />
            <YAxis yAxisId={1} tickFormatter={formatValue} stroke={theme.palette.text.secondary} />
            <YAxis yAxisId={2} orientation="right" tickFormatter={formatValue} stroke={theme.palette.text.secondary} hide={!view.right} />
            <Tooltip
              labelFormatter={(t) => stamp(Number(t))}
              formatter={(v) => formatValue(Number(v))}
              contentStyle={{ background: theme.palette.background.paper, borderColor: theme.palette.divider }}
            />
            <Legend />
            {series.map((s, i) => (
              <Line key={seriesKey(s)} yAxisId={s.axis} dataKey={seriesKey(s)} stroke={COLORS[i % COLORS.length]} dot={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Paper>

      {showSummary && (
        <SimpleTable
          dense
          empty="No data for this selection."
          rows={series.map((s) => ({ s, stats: summarize(s.values) }))}
          columns={[
            ['Series', ({ s }) => seriesKey(s)],
            ['Unit', ({ s }) => seriesUnit(s)],
            ...(['min', 'avg', 'max', 'p95'] as const).map((k): [string, (row: { stats: ReturnType<typeof summarize> }) => string] => [
              k === 'p95' ? '95th percentile' : { min: 'Minimum', avg: 'Average', max: 'Maximum' }[k],
              ({ stats }) => (stats ? formatValue(stats[k]) : '-'),
            ]),
          ]}
        />
      )}

      <Typography variant="subtitle1">Views and data</Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mt: 1 }}>
        <TextField size="small" label="View name" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button size="small" variant="outlined" disabled={!title.trim() || change.isPending} onClick={() => change.mutate({ action: 'save_view', title, ...saveInput })}>Save view</Button>
        <Button size="small" disabled={!state.views.some((v) => v.title === title) || change.isPending} onClick={() => change.mutate({ action: 'delete_view', title })}>Delete view</Button>
        <Button size="small" disabled={change.isPending} onClick={() => change.mutate({ action: 'save_default', ...saveInput })}>Save as default</Button>
        <Button size="small" disabled={change.isPending} onClick={() => change.mutate({ action: 'enable', enabled: !state.enabled })}>
          {state.enabled ? 'Disable graphing' : 'Enable graphing'}
        </Button>
        <Button size="small" color="error" disabled={change.isPending} onClick={() => setResetting(true)}>Reset graph data</Button>
      </Box>
      <ConfirmDialog
        open={resetting}
        title="Reset graph data"
        message="All recorded history is deleted and cannot be restored."
        confirmLabel="Delete history"
        destructive
        onCancel={() => setResetting(false)}
        onConfirm={() => {
          setResetting(false);
          change.mutate({ action: 'reset' });
        }}
      />
    </>
  );
}

export function RrdGraphsTab(props: Props) {
  const state = useQuery({ queryKey: [...KEY, 'state'], queryFn: () => readOpenUi<GraphState>('status/graphs') });
  return (
    <QueryBoundary query={state} companion>
      {(data) => <Graphs {...props} state={data} />}
    </QueryBoundary>
  );
}
