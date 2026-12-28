import { useQuery, useQueryClient } from '@tanstack/react-query';
import { readOpenUi, writeOpenUi, type FormValues } from '@/api/modules/openui';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import type { Field } from '@/components/shared/SpecForm';

const KEY = ['vpn', 'ipsec', 'advanced'];

const LEVELS: [string, string][] = [['-1', 'Silent'], ['0', 'Audit'], ['1', 'Control'], ['2', 'Diag'], ['3', 'Raw'], ['4', 'Highest']];

const CATEGORIES: [string, string][] = [
  ['dmn', 'Daemon'], ['mgr', 'SA manager'], ['ike', 'IKE SA'], ['chd', 'IKE child SA'], ['job', 'Job processing'],
  ['cfg', 'Configuration backend'], ['knl', 'Kernel interface'], ['net', 'Networking'], ['asn', 'ASN encoding'],
  ['enc', 'Message encoding'], ['imc', 'Integrity checker'], ['imv', 'Integrity verifier'], ['pts', 'Platform trust service'],
  ['tls', 'TLS handler'], ['esp', 'IPsec traffic'], ['lib', 'strongSwan library'],
];

const check = (key: string, label: string): Field => ({ key, label, type: 'check' });

const FIELDS: Field[] = [
  { key: 'uniqueids', label: 'Unique IDs', type: 'select', options: [['', 'Default'], ['replace', 'Yes (replace)'], ['no', 'No'], ['never', 'Never'], ['keep', 'Keep']] },
  { key: 'filtermode', label: 'IPsec filter mode', type: 'select', options: [['', 'Default'], ['enc', 'Filter on the IPsec tab (enc0)'], ['if_ipsec', 'Filter VTI and transport on assigned interfaces, block tunnel mode']] },
  check('compression', 'IP compression'),
  check('strictcrlpolicy', 'Strict certificate revocation list checking'),
  check('makebeforebreak', 'Make before break'),
  check('autoexcludelanaddress', 'Exclude LAN subnets from IPsec automatically'),
  check('async_crypto', 'Asynchronous cryptography'),
  check('unityplugin', 'Cisco Unity plugin'),
  check('pkcs11support', 'PKCS#11 support'),
  check('enableinterfacesuse', 'Strict interface binding'),
  check('acceptunencryptedmainmode', 'Accept unencrypted ID payloads in main mode'),
  { key: 'maxexchange', label: 'Maximum IKEv1 phase 2 exchanges (3 to 64)' },
  { key: 'dns-interval', label: 'FQDN endpoint resolve interval (seconds)' },
  { key: 'port', label: 'IKE port', help: 'Blank: 500.' },
  { key: 'port_nat_t', label: 'NAT-T port', help: 'Blank: 4500.' },
  { key: 'ikev2_retransmit_tries', label: 'IKEv2 retransmit tries' },
  { key: 'ikev2_retransmit_timeout', label: 'IKEv2 retransmit timeout' },
  { key: 'ikev2_retransmit_base', label: 'IKEv2 retransmit base' },
  { key: 'ikev2_retransmit_jitter', label: 'IKEv2 retransmit jitter' },
  { key: 'ikev2_retransmit_limit', label: 'IKEv2 retransmit limit' },
  check('ipsecbypass', 'Enable bypass rules'),
  { key: 'bypass_rules', label: 'Bypass rules', type: 'lines', help: 'One rule per line: source subnet, space, destination subnet.', show: (v) => v.ipsecbypass === true },
  ...CATEGORIES.map(([key, label]): Field => ({ key: `logging_${key}`, label: `Log level: ${label}`, type: 'select', options: LEVELS })),
];

export function IpsecAdvancedSection() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<FormValues>('ipsec/settings') });
  return (
    <QueryBoundary query={query} companion>
      {(settings) => (
        <SettingsForm
          fields={FIELDS}
          initial={settings}
          save={(values) => writeOpenUi('ipsec/settings', values)}
          onSaved={() => void queryClient.invalidateQueries({ queryKey: KEY })}
        />
      )}
    </QueryBoundary>
  );
}
