import type { GatewayGroup, GatewayGroupInput, GatewayGroupMember, GroupTrigger, RoutingGateway } from '@/api/modules/routing';
import { gatewayNameSchema } from './gatewayForm';

/** The names pfSense uses for the trigger levels. */
export const TRIGGER_LABELS: Record<GroupTrigger, string> = {
  down: 'Member Down',
  downloss: 'Packet Loss',
  downlatency: 'High Latency',
  downlosslatency: 'Packet Loss or High Latency',
};

export const TIERS = [1, 2, 3, 4, 5] as const;

export type GatewayGroupErrors = Partial<Record<'name' | 'descr' | 'priorities', string>>;

export type GroupCandidate = Pick<RoutingGateway, 'name' | 'ipprotocol' | 'disabled' | 'descr'>;

/** Sets the tier of one gateway (0 takes it out) and keeps the order and the virtual IP of the others. */
export function withTier(members: GatewayGroupMember[], gateway: string, tier: number): GatewayGroupMember[] {
  if (tier === 0) return members.filter((m) => m.gateway !== gateway);
  return members.some((m) => m.gateway === gateway)
    ? members.map((m) => (m.gateway === gateway ? { ...m, tier } : m))
    : [...members, { gateway, tier, virtual_ip: 'address' }];
}

/**
 * The address family of the group: an update cannot change the one it has, and a new group takes the one of
 * its first member. Undefined while any gateway may still be chosen.
 */
export function groupFamily(members: GatewayGroupMember[], gateways: GroupCandidate[], stored: GatewayGroup | null) {
  if (stored && stored.ipprotocol !== 'unknown') return stored.ipprotocol;
  return members.map((m) => gateways.find((g) => g.name === m.gateway)?.ipprotocol).find((family) => family !== undefined);
}

/**
 * The rules of the API's `RoutingGatewayGroup` and `RoutingGatewayGroupPriority` models, and pfSense's own
 * that a group and a gateway cannot share a name. `gateways` is undefined while they are not known.
 */
export function checkGatewayGroup(
  group: GatewayGroupInput,
  gateways: GroupCandidate[] | undefined,
  others: string[],
  stored: GatewayGroup | null,
): GatewayGroupErrors {
  const errors: GatewayGroupErrors = {};
  if (!stored) {
    const name = gatewayNameSchema.safeParse(group.name);
    if (!name.success) errors.name = name.error.issues[0].message;
    else if (others.includes(group.name)) errors.name = 'A gateway group with this name already exists';
    else if (gateways?.some((g) => g.name === group.name)) errors.name = 'A gateway has this name';
  }
  if (group.descr.length > 255) errors.descr = 'Must be 255 characters or less';

  const changed = JSON.stringify(group.priorities) !== JSON.stringify(stored?.priorities);
  if (group.priorities.length === 0) errors.priorities = 'Choose a tier for at least one gateway';
  else if (gateways && changed) {
    const family = groupFamily(group.priorities, gateways, stored);
    const found = group.priorities.map((m) => ({ name: m.gateway, gateway: gateways.find((g) => g.name === m.gateway) }));
    const missing = found.find((m) => !m.gateway);
    if (missing) errors.priorities = `${missing.name} no longer exists; set it to Never`;
    else if (found.some((m) => m.gateway?.ipprotocol !== family)) {
      errors.priorities = 'All gateways of a group must have the same address family';
    }
  }
  return errors;
}
