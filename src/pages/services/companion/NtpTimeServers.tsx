import { MISC_PATHS, type TimeServer } from '@/api/modules/miscServices';
import { CompanionForm } from './CompanionForm';
import { Check, Entries, Row, Select, Text } from './fields';

/** The time servers of Services > NTP. They are saved together, as that page does. */
export function NtpTimeServers() {
  return (
    <CompanionForm<{ servers: TimeServer[] }>
      path={MISC_PATHS.timeServers}
      title="Time Servers"
      problem={({ servers }) => {
        if (servers.length === 0) return 'At least one time server is needed.';
        return servers.some((s) => !s.server.trim()) ? 'Every time server needs a name or address.' : null;
      }}
    >
      {({ servers }, change) => (
        <Entries<TimeServer>
          title="Servers, pools and peers"
          noun="time server"
          items={servers}
          onChange={(next) => change({ servers: next })}
          create={() => ({ server: '', type: 'server', prefer: false, noselect: false })}
        >
          {(item, edit) => (
            <Row>
              <Text label="Host or Address" value={item.server} onChange={(server) => edit({ server })} />
              <Select label="Type" value={item.type} options={[['server', 'Server'], ['pool', 'Pool'], ['peer', 'Peer']]} onChange={(type) => edit({ type: type as TimeServer['type'] })} />
              <Check label="Prefer" checked={item.prefer} onChange={(prefer) => edit({ prefer })} />
              <Check label="No select" checked={item.noselect} disabled={item.type === 'pool'} onChange={(noselect) => edit({ noselect })} />
            </Row>
          )}
        </Entries>
      )}
    </CompanionForm>
  );
}
