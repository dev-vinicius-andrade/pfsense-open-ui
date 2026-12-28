import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem, Paper, Skeleton, TextField, Typography } from '@mui/material';
import { fetchDefaultGateways, gapQueryKeys, saveDefaultGateways, type DefaultGateways } from '@/api/modules/gaps';
import { fetchGatewayGroups, fetchRoutingGateways, routingQueryKeys } from '@/api/modules/routing';
import type { PanelLayout } from '@/layout/types';
import { RoutingPendingBannerOffPage } from '../routing/RoutingPendingBanner';

const FAMILIES = [['defaultgw4', 'inet', 'Default gateway IPv4'], ['defaultgw6', 'inet6', 'Default gateway IPv6']] as const;

export function DefaultGatewayPanel({ panelId }: { panelId: string; layout?: PanelLayout }) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Partial<DefaultGateways>>({});
  const stored = useQuery({ queryKey: gapQueryKeys.defaultGateway, queryFn: fetchDefaultGateways });
  const gateways = useQuery({ queryKey: routingQueryKeys.gateways, queryFn: fetchRoutingGateways });
  const groups = useQuery({ queryKey: routingQueryKeys.gatewayGroups, queryFn: fetchGatewayGroups });
  const saving = useMutation({
    mutationFn: (next: DefaultGateways) => saveDefaultGateways(stored.data!, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: routingQueryKeys.all });
      setEdits({});
    },
  });

  const current = stored.data;
  const value = { defaultgw4: current?.defaultgw4 ?? '', defaultgw6: current?.defaultgw6 ?? '', ...edits };
  const dirty = !!current && (value.defaultgw4 !== current.defaultgw4 || value.defaultgw6 !== current.defaultgw6);

  const namesOf = (family: 'inet' | 'inet6') => [
    ...(gateways.data ?? []).filter((g) => g.ipprotocol === family).map((g) => g.name),
    ...(current?.dynamic ?? []).filter((g) => g.ipprotocol === family).map((g) => g.name),
    ...(groups.data ?? []).filter((g) => g.ipprotocol === family).map((g) => g.name),
  ];

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <RoutingPendingBannerOffPage />
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Default Gateway</Typography>
        {stored.isLoading ? (
          <Skeleton height={80} />
        ) : stored.isError ? (
          <Alert severity="error" action={<Button size="small" onClick={() => void stored.refetch()}>Retry</Button>}>
            Failed to load the default gateway.
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {current?.dynamic === null && (
              <Alert severity="info">
                Gateways assigned by DHCP or PPPoE are not offered: that needs the endpoints of this UI (run install.sh
                on the firewall again).
              </Alert>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {FAMILIES.map(([field, family, label]) => {
                const names = namesOf(family);
                const unlisted = value[field] && value[field] !== '-' && !names.includes(value[field]);
                return (
                  <TextField
                    key={field}
                    select
                    label={label}
                    value={value[field]}
                    onChange={(e) => setEdits((now) => ({ ...now, [field]: e.target.value }))}
                    sx={{ minWidth: 260 }}
                    slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                  >
                    <MenuItem value="">Automatic</MenuItem>
                    <MenuItem value="-">None</MenuItem>
                    {names.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                    {unlisted && <MenuItem value={value[field]}>{value[field]}</MenuItem>}
                  </TextField>
                );
              })}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="contained" disabled={!dirty || saving.isPending} onClick={() => saving.mutate(value)}>
                {saving.isPending ? 'Saving...' : 'Save Default Gateway'}
              </Button>
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
