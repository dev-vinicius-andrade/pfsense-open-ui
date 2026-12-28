import { MISC_PATHS, type IgmpEntry, type IgmpSettings } from '@/api/modules/miscServices';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';
import { ListField } from '../DhcpListField';
import { CompanionForm } from './CompanionForm';
import { Check, Entries, Row, Select, Text, type Option } from './fields';

function problem({ enable, entries }: IgmpSettings): string | null {
  if (entries.some((e) => !e.ifname)) return 'Every entry needs an interface.';
  const upstream = entries.filter((e) => e.type === 'upstream').length;
  if (upstream > 1) return 'Only one upstream interface can be configured.';
  if (enable && (upstream === 0 || upstream === entries.length)) return 'Enabling needs an upstream and a downstream interface.';
  return null;
}

export function IgmpProxyTab() {
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const interfaces: Option[] = assignedIds.map((id) => [id, assignedLabels[id]]);

  return (
    <CompanionForm<IgmpSettings> path={MISC_PATHS.igmp} title="IGMP Proxy" intro="Forwards multicast from one upstream network to downstream networks." problem={problem}>
      {(v, change) => (
        <>
          <Row>
            <Check label="Enable IGMP Proxy" checked={v.enable} onChange={(enable) => change({ enable })} />
            <Check label="Verbose logging" checked={v.verbose} onChange={(verbose) => change({ verbose })} />
          </Row>
          <Entries<IgmpEntry>
            title="Interfaces"
            noun="entry"
            items={v.entries}
            onChange={(entries) => change({ entries })}
            create={() => ({ ifname: '', type: 'downstream', threshold: '', address: [], descr: '' })}
          >
            {(entry, edit) => (
              <>
                <Row>
                  <Select label="Interface" value={entry.ifname} options={interfaces} onChange={(ifname) => edit({ ifname })} />
                  <Select label="Type" value={entry.type} options={[['upstream', 'Upstream'], ['downstream', 'Downstream']]} onChange={(type) => edit({ type: type as IgmpEntry['type'] })} />
                  <Text label="Threshold" value={entry.threshold} onChange={(threshold) => edit({ threshold })} helperText="Empty for the default" />
                </Row>
                <Row>
                  <ListField label="Networks" value={entry.address} onChange={(address) => edit({ address })} placeholder="10.0.0.0/8" />
                  <Text label="Description" value={entry.descr} onChange={(descr) => edit({ descr })} />
                </Row>
              </>
            )}
          </Entries>
        </>
      )}
    </CompanionForm>
  );
}
