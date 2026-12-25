import type { GatewayGroup, StaticRouteInput } from '@/api/modules/routing';
import { FAMILY_LABELS, subnetFamily } from './ipFamily';

/** A gateway or gateway group a route can go through. */
export interface RouteTarget {
  name: string;
  ipprotocol: GatewayGroup['ipprotocol'];
  disabled?: boolean;
  isGroup?: boolean;
}

export type StaticRouteErrors = Partial<Record<'network' | 'gateway', string>>;

/**
 * The rules of the API's `StaticRoute` model that can be judged here. `aliasNames` is undefined while
 * the aliases are not known; anything that is not a subnet is then left to the API.
 */
export function checkStaticRoute(route: StaticRouteInput, targets: RouteTarget[], aliasNames?: string[]): StaticRouteErrors {
  const errors: StaticRouteErrors = {};
  const family = subnetFamily(route.network);
  const isAlias = aliasNames ? aliasNames.includes(route.network) : !family;
  if (!route.network) errors.network = 'Destination network is required';
  else if (!isAlias && !family) errors.network = 'Must be a subnet such as 10.20.0.0/16, or an existing alias';

  const target = targets.find((t) => t.name === route.gateway);
  if (!route.gateway) errors.gateway = 'Gateway is required';
  else if (target?.disabled && !route.disabled) errors.gateway = 'This gateway is disabled, so the route must be disabled too';
  else if (target && target.ipprotocol !== 'unknown' && !isAlias && family && family !== target.ipprotocol) {
    errors.gateway = `An ${FAMILY_LABELS[family]} network needs an ${FAMILY_LABELS[family]} gateway`;
  }
  return errors;
}
