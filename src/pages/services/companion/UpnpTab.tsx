import { Typography } from '@mui/material';
import { MISC_PATHS, type UpnpSettings } from '@/api/modules/miscServices';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';
import { CompanionForm } from './CompanionForm';
import { Check, Entries, MultiSelect, Row, Select, Text, type Option } from './fields';

export function UpnpTab() {
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const interfaces: Option[] = assignedIds.map((id) => [id, assignedLabels[id]]);

  return (
    <CompanionForm<UpnpSettings>
      path={MISC_PATHS.upnp}
      title="UPnP IGD & PCP"
      intro="Lets devices on the internal networks open ports by themselves."
      problem={(v) => (v.enable && !v.enable_upnp && !v.enable_natpmp ? 'Allow UPnP IGD or PCP/NAT-PMP.' : null)}
    >
      {(v, change) => (
        <>
          <Row>
            <Check label="Enable port mapping service" checked={v.enable} onChange={(enable) => change({ enable })} />
            <Check label="Allow UPnP IGD Port Mapping" checked={v.enable_upnp} onChange={(enable_upnp) => change({ enable_upnp })} />
            <Check label="Allow PCP/NAT-PMP Port Mapping" checked={v.enable_natpmp} onChange={(enable_natpmp) => change({ enable_natpmp })} />
          </Row>
          <Row>
            <Select label="External Interface" value={v.ext_iface} options={interfaces} onChange={(ext_iface) => change({ ext_iface })} />
            <MultiSelect label="Internal Interfaces" value={v.iface_array} options={interfaces} onChange={(iface_array) => change({ iface_array })} />
          </Row>
          <Typography variant="subtitle1">External Address</Typography>
          <Check label="Use STUN to determine the external address" checked={v.enable_stun} onChange={(enable_stun) => change({ enable_stun })} />
          {v.enable_stun && (
            <Row>
              <Text label="STUN Server" value={v.stun_host} onChange={(stun_host) => change({ stun_host })} />
              <Text label="STUN Port" value={v.stun_port} onChange={(stun_port) => change({ stun_port })} placeholder="3478" />
            </Row>
          )}
          <Text label="Override WAN Address" value={v.overridewanip} onChange={(overridewanip) => change({ overridewanip })} />
          <Typography variant="subtitle1">Advanced</Typography>
          <Row>
            <Text label="Download Speed (kbit/s)" value={v.download} onChange={(download) => change({ download })} />
            <Text label="Upload Speed (kbit/s)" value={v.upload} onChange={(upload) => change({ upload })} />
            <Text label="Traffic Shaping Queue" value={v.upnpqueue} onChange={(upnpqueue) => change({ upnpqueue })} />
          </Row>
          <Row>
            <Text label="Custom Presentation URL" value={v.presentationurl} onChange={(presentationurl) => change({ presentationurl })} />
            <Text label="Custom Model Number" value={v.modelnumber} onChange={(modelnumber) => change({ modelnumber })} />
          </Row>
          <Row>
            <Check label="Log mapped connections" checked={v.logpackets} onChange={(logpackets) => change({ logpackets })} />
            <Check label="Report system uptime" checked={v.sysuptime} onChange={(sysuptime) => change({ sysuptime })} />
            <Check label="Deny access by default" checked={v.permdefault} onChange={(permdefault) => change({ permdefault })} />
          </Row>
          <Entries
            title="Access Control List"
            noun="rule"
            items={v.rules.map((rule) => ({ rule }))}
            onChange={(items) => change({ rules: items.map((i) => i.rule) })}
            create={() => ({ rule: '' })}
          >
            {(item, edit) => (
              <Text label="Rule" value={item.rule} onChange={(rule) => edit({ rule })} placeholder="allow 1024-65535 192.168.1.0/24 1024-65535" />
            )}
          </Entries>
        </>
      )}
    </CompanionForm>
  );
}
