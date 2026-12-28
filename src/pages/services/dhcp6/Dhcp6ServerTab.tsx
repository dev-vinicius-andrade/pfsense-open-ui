import { useState } from 'react';
import {
  Alert, Box, Button, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { Dhcp6Change, Dhcp6Interface, Dhcp6State, Dhcp6Values } from '@/api/modules/dhcp6';
import { Dhcp6Gate } from './Dhcp6Gate';
import { EntryDialog } from './EntryDialog';
import { keaFields, mappingFields, scopeFields, type Field } from './fields';
import { InterfacePicker } from './InterfacePicker';
import { OptionRows } from './OptionRows';
import { SettingsForm } from './SettingsForm';
import { useDhcp6Change } from './useDhcp6Change';

export interface Dhcp6ServerConfig {
  showPools: boolean;
  showStaticMappings: boolean;
}

interface Editing {
  title: string;
  fields: Field[];
  stored: Dhcp6Values;
  target: Omit<Dhcp6Change, 'values'>;
  options?: boolean;
}

const KEA_TAB = '__settings';
/** Router modes under which clients are told to ask the DHCPv6 server. */
const ADVERTISED = ['managed', 'assist', 'stateless_dhcp'];

function Server({ state, config }: { state: Dhcp6State; config: Dhcp6ServerConfig }) {
  const interfaces = state.interfaces.filter((i) => i.server_available);
  const tabs = [
    ...(state.kea ? [{ id: KEA_TAB, label: 'Settings' }] : []),
    ...interfaces.map((i) => ({ id: i.id, label: i.descr })),
  ];
  const [chosen, setChosen] = useState('');
  const tab = tabs.some((t) => t.id === chosen) ? chosen : (interfaces[0]?.id ?? tabs[0]?.id ?? '');
  const iface = interfaces.find((i) => i.id === tab);

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">DHCPv6 Server</Typography>
      <Typography variant="body2" color="text.secondary">Backend: {state.backend === 'kea' ? 'Kea DHCP' : 'ISC DHCP'}</Typography>
      {state.relay_blocks_server && (
        <Alert severity="warning">DHCPv6 Relay is enabled, so the DHCPv6 server cannot be enabled on any interface.</Alert>
      )}
      {interfaces.length === 0 && (
        <Alert severity="info">The DHCPv6 server needs an interface with a static IPv6 address or Track Interface. This firewall has none.</Alert>
      )}
      {tabs.length > 0 && <InterfacePicker items={tabs} value={tab} onChange={setChosen} />}
      {tab === KEA_TAB && state.kea && <SettingsForm key={KEA_TAB} fields={keaFields(state)} stored={state.kea} target={{ action: 'save_kea' }} />}
      {iface && <Interface key={iface.id} state={state} iface={iface} config={config} />}
    </Paper>
  );
}

function Interface({ state, iface, config }: { state: Dhcp6State; iface: Dhcp6Interface; config: Dhcp6ServerConfig }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<{ label: string; change: Dhcp6Change } | null>(null);
  const remove = useDhcp6Change();
  const isc = state.backend === 'isc';
  const { subnet, settings } = iface;
  const netboot = settings.netboot === true;

  const editPool = (index: number) => {
    const pool = iface.pools.find((p) => p.index === index);
    setEditing({
      title: pool ? 'Edit Pool' : 'Add Pool',
      fields: scopeFields(state, true, pool?.ddnsdomainkey_set ?? false),
      stored: pool ?? { denyunknown: '', range_from: '', range_to: '' },
      target: { action: 'save_pool', interface: iface.id, index, target: pool?.range_from ?? '' },
    });
  };
  const editMapping = (index: number) => {
    const mapping = iface.static_mappings.find((m) => m.index === index);
    setEditing({
      title: mapping ? 'Edit Static Mapping' : 'Add Static Mapping',
      fields: mappingFields(state, netboot),
      stored: mapping ?? { duid: '', earlydnsregpolicy: 'default' },
      target: { action: 'save_mapping', interface: iface.id, index, target: mapping?.duid ?? '' },
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {settings.enable && !ADVERTISED.includes(iface.ra.ramode) && (
        <Alert severity="error">
          DHCPv6 is enabled but not advertised to clients. Set the router advertisement mode to Managed, Assisted or Stateless DHCP.
        </Alert>
      )}
      {subnet.prefix && (
        <Typography variant="body2" color="text.secondary">
          Prefix {subnet.delegated_from ? `delegated from ${subnet.delegated_from}: ` : ''}{subnet.prefix}/{subnet.length}
          {' '}({subnet.from} to {subnet.to})
        </Typography>
      )}
      <SettingsForm
        fields={scopeFields(state, false, settings.ddnsdomainkey_set)}
        stored={settings}
        target={{ action: 'save_server', interface: iface.id }}
      >
        {isc ? (values, change) => <OptionRows values={values} onChange={change} /> : undefined}
      </SettingsForm>

      <MutationErrorAlert error={remove.error} />

      {config.showPools && !isc && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1">Additional Pools</Typography>
            <Button startIcon={<AddIcon />} onClick={() => editPool(-1)}>Add Address Pool</Button>
          </Box>
          {iface.pools.length > 0 && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow><TableCell>Pool Start</TableCell><TableCell>Pool End</TableCell><TableCell>Description</TableCell><TableCell align="right">Actions</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {iface.pools.map((pool) => (
                    <TableRow key={pool.index}>
                      <TableCell>{pool.range_from}</TableCell>
                      <TableCell>{pool.range_to}</TableCell>
                      <TableCell>{pool.descr}</TableCell>
                      <TableCell align="right">
                        <IconButton size="small" aria-label={`Edit pool ${pool.range_from}`} onClick={() => editPool(pool.index)}><EditIcon fontSize="small" /></IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Delete pool ${pool.range_from}`}
                          onClick={() => setRemoving({ label: `the pool ${pool.range_from} to ${pool.range_to}`, change: { action: 'delete_pool', interface: iface.id, index: pool.index, target: pool.range_from } })}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {config.showStaticMappings && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1">DHCPv6 Static Mappings</Typography>
            <Button startIcon={<AddIcon />} onClick={() => editMapping(-1)}>Add Static Mapping</Button>
          </Box>
          {iface.static_mappings.length === 0 ? (
            <Typography variant="body2" color="text.secondary">No static mappings.</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>IPv6 Address</TableCell>
                    {!isc && <TableCell>Delegated Prefix</TableCell>}
                    <TableCell>Hostname</TableCell><TableCell>DUID</TableCell><TableCell>Description</TableCell><TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {iface.static_mappings.map((m) => (
                    <TableRow key={m.index}>
                      <TableCell>{m.ipaddrv6}</TableCell>
                      {!isc && <TableCell>{String(m.pdprefix ?? '')}</TableCell>}
                      <TableCell>{m.hostname}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{m.duid}</TableCell>
                      <TableCell>{m.descr}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <IconButton size="small" aria-label={`Edit mapping ${m.duid}`} onClick={() => editMapping(m.index)}><EditIcon fontSize="small" /></IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Delete mapping ${m.duid}`}
                          onClick={() => setRemoving({ label: `the static mapping of ${m.hostname || m.duid}`, change: { action: 'delete_mapping', interface: iface.id, index: m.index, target: m.duid } })}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {editing && <EntryDialog {...editing} options={isc && editing.target.action === 'save_pool'} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={removing !== null}
        title="Delete"
        message={`Delete ${removing?.label ?? ''}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (removing) remove.mutate(removing.change);
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </Box>
  );
}

export function Dhcp6ServerTab({ config = { showPools: true, showStaticMappings: true } }: { config?: Dhcp6ServerConfig }) {
  return <Dhcp6Gate what="the DHCPv6 server settings">{(state) => <Server state={state} config={config} />}</Dhcp6Gate>;
}
