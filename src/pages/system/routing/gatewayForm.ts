import { z } from 'zod';
import type { RoutingGatewayInput } from '@/api/modules/routing';
import { FAMILY_LABELS, addressFamily } from './ipFamily';

const whole = (min: number, max?: number) => {
  const schema = z.number('Enter a number').int('Enter a whole number').min(min, `Must be ${min} or more`);
  return max === undefined ? schema : schema.max(max, `Must be ${max} or less`);
};

/** What the API accepts as the name of a gateway or gateway group. */
export const gatewayNameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(31, 'Must be 31 characters or less')
  .regex(/^\w+$/, 'Only letters, digits and _ are allowed')
  .refine((v) => !/^\d+$/.test(v), 'Must not be only digits')
  .refine((v) => !v.startsWith('pkg_'), 'Must not start with pkg_');

/** The rules of the API's `RoutingGateway` model, so most refusals show at the field before anything is sent. */
export const gatewaySchema: z.ZodType<RoutingGatewayInput, RoutingGatewayInput> = z
  .object({
    name: gatewayNameSchema,
    descr: z.string(),
    disabled: z.boolean(),
    ipprotocol: z.enum(['inet', 'inet6']),
    interface: z.string().min(1, 'Interface is required'),
    gateway: z.string().trim().min(1, 'Gateway is required'),
    monitor_disable: z.boolean(),
    monitor: z.string().trim(),
    action_disable: z.boolean(),
    force_down: z.boolean(),
    dpinger_dont_add_static_route: z.boolean(),
    gw_down_kill_states: z.enum(['', 'none', 'down']),
    nonlocalgateway: z.boolean(),
    weight: whole(1, 30),
    data_payload: whole(1),
    latencylow: whole(1),
    latencyhigh: whole(2),
    losslow: whole(1, 99),
    losshigh: whole(2, 100),
    interval: whole(1, 3600000),
    loss_interval: whole(1),
    time_period: whole(1),
    alert_interval: whole(1),
  })
  .superRefine((d, ctx) => {
    const problem = (path: keyof RoutingGatewayInput, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (d.gateway !== 'dynamic' && addressFamily(d.gateway) !== d.ipprotocol) {
      problem('gateway', `Must be an ${FAMILY_LABELS[d.ipprotocol]} address or "dynamic"`);
    }
    if (!d.monitor_disable && d.monitor && !addressFamily(d.monitor)) problem('monitor', 'Must be an IP address');
    if (d.latencylow > d.latencyhigh) problem('latencyhigh', 'Must not be below the low threshold');
    if (d.losslow > d.losshigh) problem('losshigh', 'Must not be below the low threshold');
    if (d.latencyhigh > d.loss_interval) problem('loss_interval', 'Must not be below the high latency threshold');
    if (d.time_period <= 2 * d.interval + d.loss_interval) {
      problem('time_period', 'Must be more than twice the probe interval plus the loss interval');
    }
    if (d.alert_interval <= d.interval) problem('alert_interval', 'Must be more than the probe interval');
  });

type NumberField = {
  [K in keyof RoutingGatewayInput]: RoutingGatewayInput[K] extends number ? K : never;
}[keyof RoutingGatewayInput];

export const GATEWAY_NUMBERS: { name: NumberField; label: string; hint: string }[] = [
  { name: 'weight', label: 'Weight', hint: 'Share of the traffic in a gateway group, 1-30. Default: 1' },
  { name: 'data_payload', label: 'Data Payload', hint: 'Bytes sent in each probe. Default: 1' },
  { name: 'latencylow', label: 'Low Latency Threshold (ms)', hint: 'Default: 200' },
  { name: 'latencyhigh', label: 'High Latency Threshold (ms)', hint: 'Default: 500' },
  { name: 'losslow', label: 'Low Packet Loss Threshold (%)', hint: 'Default: 10' },
  { name: 'losshigh', label: 'High Packet Loss Threshold (%)', hint: 'Default: 20' },
  { name: 'interval', label: 'Probe Interval (ms)', hint: 'Default: 500' },
  { name: 'loss_interval', label: 'Loss Interval (ms)', hint: 'Time before a probe counts as lost. Default: 2000' },
  { name: 'time_period', label: 'Time Period (ms)', hint: 'Time over which results are averaged. Default: 60000' },
  { name: 'alert_interval', label: 'Alert Interval (ms)', hint: 'Time between checks for an alert. Default: 1000' },
];
