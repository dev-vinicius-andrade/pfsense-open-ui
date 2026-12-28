import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Tooltip } from '@mui/material';
import ListIcon from '@mui/icons-material/ListAlt';
import { fetchRows, packageQueryKey, type PackageRow } from '@/api/modules/bindRadius';
import { retryUnlessClientError } from '@/api/modules/services';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';
import { ObjectTable, PackageList } from '../packages/PackageList';
import { PackageGate } from '../packages/PackageGate';
import { PackageSettings } from '../packages/PackageSettings';
import { PackageTabs } from '../packages/PackageTabs';
import {
  aclGroups, recordGroups, settingsGroups, syncGroups, syncHostGroups, viewGroups, zoneGroups, type Options,
} from './fields';

export interface BindConfig {
  showViews?: boolean;
  showAccessLists?: boolean;
  showSync?: boolean;
  compactMode?: boolean;
}

const BASE = '/services/bind';
const join = (value: unknown) => (Array.isArray(value) && value.length > 0 ? value.join(', ') : '-');

/** Names of a list, for the fields that refer to it. */
function useNames(path: string): Options {
  const { data } = useQuery({ queryKey: [...packageQueryKey, path], queryFn: () => fetchRows(path), retry: retryUnlessClientError });
  return (data ?? []).map((row) => [String(row.name), String(row.name)]);
}

function Records({ zoneName, onClose }: { zoneName: string; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Records of {zoneName}</DialogTitle>
      <DialogContent>
        <PackageGate queryKey={[...packageQueryKey, `${BASE}/zones`]} queryFn={() => fetchRows(`${BASE}/zones`)}>
          {(zones) => {
            const zone = zones.find((z) => z.name === zoneName);
            if (!zone) return <Alert severity="error">This zone no longer exists.</Alert>;
            return (
              <ObjectTable
                title="Records"
                noun="Record"
                one={`${BASE}/zone/record`}
                parentId={zone.id}
                nameKey="name"
                rows={(zone.records as PackageRow[] | null) ?? []}
                groups={recordGroups(zone.reversev4 === true)}
                columns={[
                  ['Name', (r) => String(r.name)],
                  ['Type', (r) => String(r.type)],
                  ['Priority', (r) => (r.priority ?? '-') as string],
                  ['Data', (r) => String(r.rdata ?? '')],
                ]}
              />
            );
          }}
        </PackageGate>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

function Zones({ compact }: { compact: boolean }) {
  const views = useNames(`${BASE}/views`);
  const acls = useNames(`${BASE}/access_lists`);
  const [records, setRecords] = useState<string | null>(null);
  return (
    <Box>
      <PackageList
        title="Zones"
        noun="Zone"
        many={`${BASE}/zones`}
        one={`${BASE}/zone`}
        nameKey="name"
        compact={compact}
        groups={zoneGroups(views, acls)}
        columns={[
          ['Zone', (r) => String(r.name)],
          ['Type', (r) => String(r.type)],
          ['Views', (r) => join(r.view)],
          ['Status', (r) => (r.disabled ? 'Disabled' : 'Enabled')],
          ['Description', (r) => String(r.description ?? '')],
        ]}
        actions={(r) => (r.type === 'master' || r.type === 'redirect') && (
          <Tooltip title="Records">
            <IconButton size="small" aria-label={`Records of ${String(r.name)}`} onClick={() => setRecords(String(r.name))}>
              <ListIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      />
      {records !== null && <Records zoneName={records} onClose={() => setRecords(null)} />}
    </Box>
  );
}

function Views({ compact }: { compact: boolean }) {
  const acls = useNames(`${BASE}/access_lists`);
  return (
    <PackageList
      title="Views"
      noun="View"
      many={`${BASE}/views`}
      one={`${BASE}/view`}
      nameKey="name"
      compact={compact}
      groups={viewGroups(acls)}
      columns={[
        ['Name', (r) => String(r.name)],
        ['Recursion', (r) => (r.recursion ? 'Yes' : 'No')],
        ['Match Clients', (r) => join(r.match_clients)],
        ['Description', (r) => String(r.descr ?? '')],
      ]}
    />
  );
}

function Settings() {
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const interfaces: Options = [['All', 'All'], ...assignedIds.map((id): [string, string] => [id, assignedLabels[id] ?? id]), ['lo0', 'Localhost']];
  return <PackageSettings title="BIND Settings" path={`${BASE}/settings`} groups={settingsGroups(interfaces)} />;
}

export function BindTab({ config = {} }: { config?: BindConfig }) {
  const { showViews = true, showAccessLists = true, showSync = true, compactMode = false } = config;
  return (
    <PackageTabs
      tabs={[
        { id: 'zones', label: 'Zones', content: <Zones compact={compactMode} /> },
        { id: 'views', label: 'Views', hidden: !showViews, content: <Views compact={compactMode} /> },
        {
          id: 'acls',
          label: 'Access Lists',
          hidden: !showAccessLists,
          content: (
            <PackageList
              title="Access Lists"
              noun="Access List"
              many={`${BASE}/access_lists`}
              one={`${BASE}/access_list`}
              nameKey="name"
              compact={compactMode}
              groups={aclGroups}
              columns={[
                ['Name', (r) => String(r.name)],
                ['Networks', (r) => join((r.entries as { value: string }[] | null)?.map((e) => e.value))],
                ['Description', (r) => String(r.description ?? '')],
              ]}
            />
          ),
        },
        { id: 'settings', label: 'Settings', content: <Settings /> },
        {
          id: 'sync',
          label: 'Sync',
          hidden: !showSync,
          content: (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <PackageSettings title="XMLRPC Sync" path={`${BASE}/sync/settings`} groups={syncGroups} />
              <PackageList
                title="Sync Hosts"
                noun="Sync Host"
                many={`${BASE}/sync/remote_hosts`}
                one={`${BASE}/sync/remote_host`}
                nameKey="ipaddress"
                compact={compactMode}
                groups={syncHostGroups}
                columns={[
                  ['Address', (r) => `${String(r.syncprotocol)}://${String(r.ipaddress)}:${String(r.syncport)}`],
                  ['Username', (r) => String(r.username ?? '')],
                  ['Status', (r) => (r.syncdestinenable ? 'Enabled' : 'Disabled')],
                ]}
              />
            </Box>
          ),
        },
      ]}
    />
  );
}
