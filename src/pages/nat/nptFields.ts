import type { RecordField } from '@/components/shared/recordBody';

/** The fields of the stock NPt edit page. `delegated`: interfaces that track a delegated prefix. */
export function nptFields(interfaces: [string, string][], delegated: [string, string][]): RecordField[] {
  return [
    { key: 'disabled', label: 'Disabled', type: 'bool' },
    { key: 'interface', label: 'Interface', type: 'select', options: interfaces, required: true, help: 'Usually WAN.' },
    { key: 'src', label: 'Internal IPv6 Prefix', type: 'text', required: true, help: 'e.g. fd00:1234::' },
    { key: 'srcmask', label: 'Internal Prefix Length', type: 'number', required: true },
    { key: 'srcnot', label: 'Not (invert the internal prefix)', type: 'bool' },
    { key: 'dsttype', label: 'External Prefix Type', type: 'select', options: [['network', 'Prefix'], ...delegated], required: true },
    { key: 'dst', label: 'External IPv6 Prefix', type: 'text', required: true, show: (v) => v.dsttype === 'network' },
    { key: 'dstmask', label: 'External Prefix Length', type: 'number', required: true, show: (v) => v.dsttype === 'network', help: 'Must equal the internal one.' },
    { key: 'dstnot', label: 'Not (invert the external prefix)', type: 'bool' },
    { key: 'descr', label: 'Description', type: 'text' },
  ];
}
