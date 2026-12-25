import { useQuery } from '@tanstack/react-query';
import { fetchAvailableInterfaces, fetchInterfaces, fetchLaggs } from '@/api/modules/interfaces';

/** Assigned interfaces (`wan`, `lan`, `opt1`...) with their physical port, and physical ports not yet used by a VLAN parent pick. */
export function useInterfaceOptions(enabled: boolean) {
  const assigned = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces, enabled });
  const available = useQuery({ queryKey: ['available-interfaces'], queryFn: fetchAvailableInterfaces, enabled });
  const assignedList = assigned.data ?? [];
  const ports = new Set<string>();
  // The list also has tunnels, VLANs and VPN devices, which cannot carry a VLAN.
  for (const a of available.data ?? []) if (a.macaddr || /^lagg\d+$/.test(a.port)) ports.add(a.port);
  for (const a of assignedList) if (a.if) ports.add(a.if);
  return {
    assignedIds: assignedList.map((a) => a.id),
    assignedLabels: Object.fromEntries(assignedList.map((a) => [a.id, a.descr || a.id])),
    ports: [...ports],
  };
}

/**
 * Ports that can go into a LAGG, with their MAC address: physical, not assigned to an interface and not in another
 * LAGG. The API takes any port, also the one WAN runs on, so the form must not offer those. `current` are the
 * members of the LAGG being edited.
 */
export function useLaggPorts(enabled: boolean, current: string[]) {
  const available = useQuery({ queryKey: ['available-interfaces'], queryFn: fetchAvailableInterfaces, enabled });
  const laggs = useQuery({ queryKey: ['laggs'], queryFn: fetchLaggs, enabled });
  const taken = new Set((laggs.data ?? []).flatMap((l) => l.members));
  const free = (available.data ?? []).filter((a) => a.macaddr && !a.inUseBy && !taken.has(a.port)).map((a) => a.port);
  return {
    ports: [...new Set([...current, ...free])],
    macs: Object.fromEntries((available.data ?? []).map((a) => [a.port, a.macaddr])),
    isLoading: available.isLoading || laggs.isLoading,
  };
}
