import { useState } from 'react';
import { Box, Button, Tab, Tabs } from '@mui/material';
import type { PortalState, PortalZone } from '@/api/modules/captivePortal';
import type { FormValues } from '@/api/modules/openui';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  haFields, HOSTNAME_FIELDS, IP_FIELDS, MAC_FIELDS, ROLL_FIELDS, settingsGroups, voucherFields,
} from './fields';
import { saveDownload } from './files';
import { SettingsCard } from './SettingsCard';
import { FileManager, PageUploads } from './Uploads';
import { usePortalChange } from './usePortalChange';
import { ZoneList } from './ZoneList';

const TABS = ['Configuration', 'MACs', 'Allowed IP Addresses', 'Allowed Hostnames', 'Vouchers', 'High Availability', 'File Manager'];

const limits = (row: { bw_up: string; bw_down: string }) => ({ bw_up: row.bw_up, bw_down: row.bw_down });
const speed = (row: { bw_up: string; bw_down: string }) => `${row.bw_up || '-'} / ${row.bw_down || '-'}`;

function Lists({ tab, zone, dense }: { tab: number; zone: PortalZone; dense: boolean }) {
  const change = usePortalChange();
  const name = zone.name;
  const request = (action: string) => (values: FormValues, previous: string) => ({ ...values, action, zone: name, previous });
  const removal = (action: string) => (previous: string) => ({ action, zone: name, previous });
  const shared = { change, dense };
  const failed = <MutationErrorAlert error={change.error} sx={{ mb: 1 }} />;

  if (tab === 1) {
    return (
      <>
        {failed}
        <ZoneList
          {...shared}
          noun="MAC address"
          rows={zone.macs}
          fields={MAC_FIELDS}
          blank={{ mac_action: 'pass', mac: '', username: '', descr: '', bw_up: '', bw_down: '' }}
          keyOf={(m) => m.mac}
          values={(m) => ({ mac_action: m.action, mac: m.mac, username: m.username, descr: m.descr, ...limits(m) })}
          save={request('mac_save')}
          remove={removal('mac_delete')}
          columns={[['Action', (m) => (m.action === 'block' ? 'Block' : 'Pass')], ['MAC address', (m) => m.mac], ['User name', (m) => m.username || '-'], ['Up / down (Kbit/s)', speed], ['Description', (m) => m.descr || '-']]}
        />
      </>
    );
  }
  if (tab === 2) {
    return (
      <>
        {failed}
        <ZoneList
          {...shared}
          noun="IP address"
          rows={zone.ips}
          fields={IP_FIELDS}
          blank={{ dir: 'both', ip: '', sn: '32', descr: '', bw_up: '', bw_down: '' }}
          keyOf={(r) => r.ip}
          values={(r) => ({ dir: r.dir, ip: r.ip, sn: r.sn, descr: r.descr, ...limits(r) })}
          save={request('ip_save')}
          remove={removal('ip_delete')}
          columns={[['Direction', (r) => r.dir], ['IP address', (r) => `${r.ip}/${r.sn}`], ['Up / down (Kbit/s)', speed], ['Description', (r) => r.descr || '-']]}
        />
      </>
    );
  }
  if (tab === 3) {
    return (
      <>
        {failed}
        <ZoneList
          {...shared}
          noun="hostname"
          rows={zone.hostnames}
          fields={HOSTNAME_FIELDS}
          blank={{ dir: 'both', hostname: '', descr: '', bw_up: '', bw_down: '' }}
          keyOf={(r) => r.hostname}
          values={(r) => ({ dir: r.dir, hostname: r.hostname, descr: r.descr, ...limits(r) })}
          save={request('host_save')}
          remove={removal('host_delete')}
          columns={[['Direction', (r) => r.dir], ['Host name', (r) => r.hostname], ['Up / down (Kbit/s)', speed], ['Description', (r) => r.descr || '-']]}
        />
      </>
    );
  }
  return (
    <>
      {failed}
      <ZoneList
        {...shared}
        noun="voucher roll"
        disabled={!zone.vouchers.enable}
        rows={zone.vouchers.rolls}
        fields={ROLL_FIELDS}
        blank={{ number: '', minutes: '', count: '', descr: '' }}
        keyOf={(r) => r.number}
        values={(r) => ({ ...r })}
        save={request('roll_save')}
        remove={removal('roll_delete')}
        columns={[['Roll #', (r) => r.number], ['Minutes/Ticket', (r) => r.minutes], ['# of Tickets', (r) => r.count], ['Comment', (r) => r.descr || '-']]}
        actions={(r) => (
          <Button size="small" onClick={() => change.mutate({ action: 'roll_csv', zone: name, number: r.number }, { onSuccess: (s) => s.result && saveDownload(s.result) })}>
            Export CSV
          </Button>
        )}
      />
    </>
  );
}

export function ZoneDetails({ state, zone, dense }: { state: PortalState; zone: PortalZone; dense: boolean }) {
  const [tab, setTab] = useState(0);
  const { vouchers, ha } = zone;
  return (
    <Box>
      <Tabs value={tab} onChange={(_, next: number) => setTab(next)} variant="scrollable" sx={{ mb: 2 }}>
        {TABS.map((label) => <Tab key={label} label={label} />)}
      </Tabs>
      {tab === 0 && (
        <>
          <SettingsCard
            groups={settingsGroups(state, zone)}
            initial={zone.settings}
            input={(values) => ({ ...values, action: 'settings', zone: zone.name })}
          />
          <PageUploads zone={zone} />
        </>
      )}
      {tab >= 1 && tab <= 3 && <Lists key={tab} tab={tab} zone={zone} dense={dense} />}
      {tab === 4 && (
        <>
          <Lists tab={tab} zone={zone} dense={dense} />
          <SettingsCard
            groups={[{ title: 'Vouchers', fields: voucherFields(zone) }]}
            initial={{
              enable: vouchers.enable, publickey: vouchers.publickey, privatekey: '', generate_keys: false, clear_privatekey: false,
              charset: vouchers.charset, rollbits: vouchers.rollbits, ticketbits: vouchers.ticketbits,
              checksumbits: vouchers.checksumbits, magic: vouchers.magic, msgnoaccess: vouchers.msgnoaccess, msgexpired: vouchers.msgexpired,
            }}
            input={(values) => ({ ...values, action: 'voucher_settings', zone: zone.name })}
          />
        </>
      )}
      {tab === 5 && (
        <SettingsCard
          groups={[{ title: 'High Availability', fields: haFields(zone) }]}
          initial={{ enablebackwardsync: ha.enablebackwardsync, backwardsyncip: ha.backwardsyncip, backwardsyncuser: ha.backwardsyncuser, backwardsyncpassword: '' }}
          input={(values) => ({ ...values, action: 'ha', zone: zone.name })}
        />
      )}
      {tab === 6 && <FileManager zone={zone} limit={state.file_limit} dense={dense} />}
    </Box>
  );
}
