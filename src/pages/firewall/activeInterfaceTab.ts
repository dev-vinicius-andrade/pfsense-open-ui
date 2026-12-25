export const FLOATING_TAB_KEY = '__floating__';
export const IFACE_PARAM = 'iface';

/**
 * The interface tab the rules page is on: `?iface=` when it names the floating tab or an interface
 * this box has, else the first interface. A link such as `?iface=lan` on a box with only WAN must
 * not reach the rule table or the new-rule form, which would post an interface the REST API refuses.
 * Before the interfaces have loaded the parameter cannot be checked, so it is taken as it is.
 */
export function resolveActiveInterfaceTab(
  param: string | null,
  interfaces: ReadonlyArray<{ id: string }> | undefined,
): string {
  if (!interfaces) return param ?? '';
  if (param === FLOATING_TAB_KEY || (param && interfaces.some((i) => i.id === param))) return param;
  return interfaces[0]?.id ?? '';
}
