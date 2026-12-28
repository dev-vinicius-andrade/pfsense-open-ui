import { useQuery } from '@tanstack/react-query';
import { Alert, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import { ListSection } from '@/components/shared/ListSection';
import {
  deleteWatchdog, fetchWatchdogs, gapQueryKeys, saveWatchdog, type Watchdog,
} from '@/api/modules/gaps';
import { retryUnlessClientError } from '@/api/modules/services';
import { fetchServices } from '@/api/modules/status';

type Input = { name: string; notify: boolean };

/** Services > Service Watchdog, from the package of that name: restarts a service that stops. */
export function ServiceWatchdogSection() {
  const { error } = useQuery({ queryKey: gapQueryKeys.watchdogs, queryFn: fetchWatchdogs, retry: retryUnlessClientError });
  const { data: services } = useQuery({ queryKey: ['services', 'watchable'], queryFn: fetchServices });
  const names = [...new Map((services ?? []).map((s) => [s.name, s.description])).entries()];

  if (error) {
    const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
    return (
      <Alert severity="info">
        {message ?? 'The watched services could not be loaded.'} This needs the Service_Watchdog package (System &gt;
        Packages).
      </Alert>
    );
  }

  return (
    <ListSection<Watchdog, Input>
      title="Watched Services"
      noun="Watched Service"
      queryKey={gapQueryKeys.watchdogs}
      fetch={fetchWatchdogs}
      emptyMessage="No service is watched."
      save={saveWatchdog}
      remove={deleteWatchdog}
      blank={{ name: '', notify: false }}
      columns={[
        ['Service', (w) => w.name],
        ['Description', (w) => w.description || '-'],
        ['Notify', (w) => (w.notify ? 'Yes' : 'No')],
      ]}
      form={(value, onChange) => (
        <>
          <TextField select required label="Service" value={value.name} onChange={(e) => onChange('name', e.target.value)}>
            {names.map(([name, description]) => <MenuItem key={name} value={name}>{`${name} - ${description}`}</MenuItem>)}
            {value.name && !names.some(([name]) => name === value.name) && <MenuItem value={value.name}>{value.name}</MenuItem>}
          </TextField>
          <FormControlLabel
            control={<Checkbox checked={value.notify} onChange={(e) => onChange('notify', e.target.checked)} />}
            label="Send a notification when it is found stopped"
          />
        </>
      )}
      // Saved at once, there is nothing to apply.
      onChanged={() => {}}
    />
  );
}
