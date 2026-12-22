import { z } from 'zod';
import type { SystemDns, SystemHostname, SystemTimezone } from '@/api/modules/system';

/** One form for the whole General Setup card: hostname, timezone and DNS are saved together. */
export const generalSetupSchema = z.object({
  hostname: z.string().min(1, 'Hostname is required').max(63),
  domain: z.string().max(253),
  timezone: z.string(),
  dns_servers: z.array(z.string()),
  dns_gateway_override: z.boolean(),
  dns_allow_override: z.boolean(),
});

export type GeneralSetupFormData = z.infer<typeof generalSetupSchema>;

export const EMPTY_GENERAL_SETUP: GeneralSetupFormData = {
  hostname: '',
  domain: '',
  timezone: '',
  dns_servers: [],
  dns_gateway_override: false,
  dns_allow_override: true,
};

/** The changed values, grouped by the endpoint that saves them. A group is absent when nothing in it changed. */
export interface GeneralSetupChanges {
  hostname?: Partial<SystemHostname>;
  timezone?: Partial<SystemTimezone>;
  dns?: Partial<SystemDns>;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

export function diffGeneralSetup(
  saved: GeneralSetupFormData,
  current: GeneralSetupFormData,
): GeneralSetupChanges {
  const changes: GeneralSetupChanges = {};

  const hostname: Partial<SystemHostname> = {};
  if (current.hostname !== saved.hostname) hostname.hostname = current.hostname;
  if (current.domain !== saved.domain) hostname.domain = current.domain;
  if (Object.keys(hostname).length > 0) changes.hostname = hostname;

  if (current.timezone !== saved.timezone && current.timezone) {
    changes.timezone = { timezone: current.timezone };
  }

  const dns: Partial<SystemDns> = {};
  if (!sameList(current.dns_servers, saved.dns_servers)) dns.dns_servers = current.dns_servers;
  if (current.dns_gateway_override !== saved.dns_gateway_override) {
    dns.dns_gateway_override = current.dns_gateway_override;
  }
  if (current.dns_allow_override !== saved.dns_allow_override) {
    dns.dns_allow_override = current.dns_allow_override;
  }
  if (Object.keys(dns).length > 0) changes.dns = dns;

  return changes;
}

/** Form fields owned by each save group, used to mark a group as saved after its request succeeds. */
export const GROUP_FIELDS = {
  hostname: ['hostname', 'domain'],
  timezone: ['timezone'],
  dns: ['dns_servers', 'dns_gateway_override', 'dns_allow_override'],
} as const satisfies Record<keyof GeneralSetupChanges, readonly (keyof GeneralSetupFormData)[]>;

export const GROUP_LABELS: Record<keyof GeneralSetupChanges, string> = {
  hostname: 'Hostname',
  timezone: 'Timezone',
  dns: 'DNS settings',
};
