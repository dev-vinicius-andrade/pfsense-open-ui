import { Typography } from '@mui/material';
import { MISC_PATHS, NTP_FLAGS, type NtpAclNetwork, type NtpAcls, type NtpFlag } from '@/api/modules/miscServices';
import { CompanionForm } from './CompanionForm';
import { Check, Entries, Row, Text } from './fields';

function Flags({ values, onChange }: { values: Record<NtpFlag, boolean>; onChange: (changes: Partial<Record<NtpFlag, boolean>>) => void }) {
  return (
    <Row>
      {NTP_FLAGS.map(([name, label]) => (
        <Check key={name} label={label} checked={values[name]} onChange={(on) => onChange({ [name]: on })} />
      ))}
    </Row>
  );
}

export function NtpAclTab() {
  return (
    <CompanionForm<NtpAcls>
      path={MISC_PATHS.ntpAcls}
      title="NTP Access Restrictions"
      problem={({ networks }) => (networks.some((n) => !n.network.trim() || !n.mask.trim()) ? 'Every network needs an address and a prefix length.' : null)}
    >
      {(v, change) => (
        <>
          <Typography variant="subtitle1">Default restrictions</Typography>
          <Flags values={v} onChange={change} />
          <Entries<NtpAclNetwork>
            title="Networks with their own restrictions"
            noun="network"
            items={v.networks}
            onChange={(networks) => change({ networks })}
            create={() => ({ network: '', mask: '24', kod: false, nomodify: false, noquery: false, noserve: false, nopeer: false, notrap: false })}
          >
            {(item, edit) => (
              <>
                <Row>
                  <Text label="Address" value={item.network} onChange={(network) => edit({ network })} />
                  <Text label="Prefix Length" value={item.mask} onChange={(mask) => edit({ mask })} />
                </Row>
                <Flags values={item} onChange={edit} />
              </>
            )}
          </Entries>
        </>
      )}
    </CompanionForm>
  );
}
