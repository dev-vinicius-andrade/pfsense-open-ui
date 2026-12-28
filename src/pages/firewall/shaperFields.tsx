import type { RecordField, RecordValues } from '@/components/shared/recordBody';
import {
  AQM_PARAMS, BANDWIDTH_TYPES, LIMITER_AQMS, LIMITER_MASKS, LIMITER_SCHEDULERS, PIE_FLAGS, SCHEDULERS,
  SCHEDULER_PARAMS, type LimiterBandwidth, type Scheduler,
} from '@/api/modules/shaper';
import { BandwidthRows } from './BandwidthRows';

const options = (values: readonly string[]): [string, string][] => values.map((v) => [v, v]);
const BW_TYPES = options(BANDWIDTH_TYPES);

export function shaperFields(interfaces: [string, string][], editing: boolean): RecordField[] {
  return [
    { key: 'interface', label: 'Interface', type: 'select', options: interfaces, required: true, disabled: editing },
    { key: 'enabled', label: 'Enabled', type: 'bool' },
    { key: 'scheduler', label: 'Scheduler', type: 'select', options: options(SCHEDULERS), required: true, help: 'Changing it changes the queues too.' },
    { key: 'bandwidth', label: 'Bandwidth', type: 'number', required: true },
    { key: 'bandwidthtype', label: 'Bandwidth Unit', type: 'select', options: BW_TYPES, required: true },
    { key: 'qlimit', label: 'Queue Limit (packets)', type: 'number', show: (v) => v.scheduler !== 'CODELQ' },
    { key: 'tbrconfig', label: 'TBR Size (bytes)', type: 'number', help: 'Empty: worked out from the bandwidth.' },
  ];
}

export function queueFields(scheduler: Scheduler): RecordField[] {
  const on = (...list: Scheduler[]) => () => list.includes(scheduler);
  const shares = on('FAIRQ', 'CBQ', 'HFSC');
  const curve = (key: 'upperlimit' | 'realtime' | 'linkshare', label: string): RecordField[] => {
    const show = (v: RecordValues) => scheduler === 'HFSC' && Boolean(v[key]);
    return [
      { key, label, type: 'bool', show: on('HFSC') },
      { key: `${key}_m1`, label: `${label} m1 (burst, e.g. 20Mb)`, type: 'text', show, empty: 'null' },
      { key: `${key}_d`, label: `${label} d (burst milliseconds)`, type: 'number', show },
      { key: `${key}_m2`, label: `${label} m2 (e.g. 10Mb)`, type: 'text', show, required: true },
    ];
  };
  return [
    { key: 'name', label: 'Queue Name', type: 'text', required: true, help: 'Up to 15 letters, numbers or _' },
    { key: 'enabled', label: 'Enabled', type: 'bool' },
    { key: 'default', label: 'Default queue', type: 'bool' },
    { key: 'priority', label: 'Priority', type: 'number', empty: 'omit', show: on('FAIRQ', 'CBQ', 'PRIQ'), help: scheduler === 'PRIQ' ? '0 to 15, one per queue' : '0 to 7, one per queue' },
    { key: 'bandwidth', label: 'Bandwidth', type: 'number', required: true, show: shares },
    { key: 'bandwidthtype', label: 'Bandwidth Unit', type: 'select', options: BW_TYPES, show: shares, empty: 'omit' },
    { key: 'qlimit', label: 'Queue Limit (packets)', type: 'number', required: true },
    { key: 'description', label: 'Description', type: 'text' },
    { key: 'red', label: 'Random Early Detection (RED)', type: 'bool' },
    { key: 'rio', label: 'RED In and Out (RIO)', type: 'bool' },
    { key: 'ecn', label: 'Explicit Congestion Notification (ECN)', type: 'bool' },
    { key: 'codel', label: 'CoDel active queue', type: 'bool' },
    { key: 'borrow', label: 'Borrow from other queues', type: 'bool', show: on('CBQ') },
    { key: 'buckets', label: 'Buckets', type: 'number', show: on('FAIRQ') },
    { key: 'hogs', label: 'Bandwidth limit per host (hogs)', type: 'number', show: on('FAIRQ') },
    ...curve('upperlimit', 'Upper Limit'),
    ...curve('realtime', 'Real Time'),
    ...curve('linkshare', 'Link Share'),
  ];
}

/** `child`: a queue of a limiter, which has a weight where the limiter has bandwidth, scheduler and delay. */
export function limiterFields(child: boolean, schedules: string[] = []): RecordField[] {
  const masked = (v: RecordValues) => v.mask !== 'none';
  const params = (of: 'aqm' | 'sched', table: Record<string, string[]>): RecordField[] =>
    Object.entries(table).flatMap(([kind, names]) =>
      names.map((name): RecordField => ({
        key: `param_${kind}_${name}`, label: `${kind} ${name}`, type: 'number', empty: 'omit', show: (v) => v[of] === kind,
      })),
    );
  const fields: RecordField[] = [
    { key: 'name', label: 'Name', type: 'text', required: true, help: 'Letters, numbers, _ and -' },
    { key: 'enabled', label: 'Enabled', type: 'bool' },
    { key: 'description', label: 'Description', type: 'text' },
  ];
  if (child) {
    fields.push({ key: 'weight', label: 'Weight', type: 'number', help: '1 to 100: share of the limiter' });
  } else {
    fields.push({
      key: 'bandwidth', label: 'Bandwidth', type: 'custom',
      render: (value, onChange) => <BandwidthRows value={value as LimiterBandwidth[]} onChange={onChange} schedules={schedules} />,
    });
  }
  fields.push(
    { key: 'mask', label: 'Mask', type: 'select', options: [[LIMITER_MASKS[0], 'None'], [LIMITER_MASKS[1], 'Source addresses'], [LIMITER_MASKS[2], 'Destination addresses']], help: 'A mask gives every address its own pipe.' },
    { key: 'maskbits', label: 'IPv4 Mask Bits', type: 'number', show: masked },
    { key: 'maskbitsv6', label: 'IPv6 Mask Bits', type: 'number', show: masked },
    { key: 'qlimit', label: 'Queue Length', type: 'number' },
    ...(child ? [] : [{ key: 'delay', label: 'Delay (ms)', type: 'number' } as RecordField]),
    { key: 'plr', label: 'Packet Loss Rate', type: 'number', help: '0 to 1, e.g. 0.01' },
    { key: 'buckets', label: 'Buckets', type: 'number', help: '16 to 65535' },
    { key: 'aqm', label: 'Queue Management', type: 'select', options: options(LIMITER_AQMS), required: true },
    ...params('aqm', AQM_PARAMS),
    ...PIE_FLAGS.map(([key, label]): RecordField => ({ key, label: `PIE: ${label}`, type: 'bool', show: (v) => v.aqm === 'pie' })),
  );
  if (!child) {
    fields.push(
      { key: 'sched', label: 'Scheduler', type: 'select', options: options(LIMITER_SCHEDULERS), required: true },
      ...params('sched', SCHEDULER_PARAMS),
      { key: 'ecn', label: 'ECN', type: 'bool', show: (v) => v.aqm !== 'droptail' && String(v.sched).startsWith('fq_') },
    );
  }
  return fields;
}

export const NEW_LIMITER = {
  enabled: true, mask: 'none', maskbits: 32, maskbitsv6: 128, aqm: 'droptail', sched: 'wf2q+',
  bandwidth: [{ bw: 10, bwscale: 'Mb', bwsched: 'none' }] as LimiterBandwidth[],
};
export const NEW_LIMITER_QUEUE = { enabled: true, mask: 'none', maskbits: 32, maskbitsv6: 128, aqm: 'droptail' };
