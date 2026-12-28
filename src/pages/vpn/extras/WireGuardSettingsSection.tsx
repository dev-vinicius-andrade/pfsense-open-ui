import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchWireGuardSettings, saveWireGuardSettings } from '@/api/modules/vpnStatus';
import type { FormValues } from '@/api/modules/openui';
import { changedFields } from '@/api/wireDiff';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import type { Field } from '@/components/shared/SpecForm';

const KEY = ['vpn', 'wireguard', 'settings'];

const FIELDS: Field[] = [
  { key: 'enable', label: 'Enable WireGuard', type: 'check' },
  { key: 'keep_conf', label: 'Keep the configuration when the package is removed', type: 'check' },
  { key: 'resolve_interval_track', label: 'Track the filter hosts interval for endpoint resolving', type: 'check' },
  { key: 'resolve_interval', label: 'Endpoint host name resolve interval (seconds)', show: (v) => v.resolve_interval_track !== true },
  { key: 'interface_group', label: 'Interface group membership', type: 'select', options: [['all', 'All tunnels'], ['unassigned', 'Only unassigned tunnels'], ['none', 'None']] },
  { key: 'hide_secrets', label: 'Hide secrets in the pfSense web interface', type: 'check' },
  { key: 'hide_peers', label: 'Hide peers in the pfSense web interface', type: 'check' },
];

export function WireGuardSettingsSection() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: fetchWireGuardSettings });
  return (
    <QueryBoundary query={query}>
      {(settings) => {
        const initial = Object.fromEntries(FIELDS.map((f) => [f.key, f.type === 'check' ? settings[f.key] === true : String(settings[f.key] ?? '')])) as FormValues;
        const save = (values: FormValues) => {
          const changes = changedFields(initial, values);
          if ('resolve_interval' in changes) changes.resolve_interval = Number(changes.resolve_interval);
          return saveWireGuardSettings(changes);
        };
        return <SettingsForm fields={FIELDS} initial={initial} save={save} onSaved={() => void queryClient.invalidateQueries({ queryKey: KEY })} />;
      }}
    </QueryBoundary>
  );
}
