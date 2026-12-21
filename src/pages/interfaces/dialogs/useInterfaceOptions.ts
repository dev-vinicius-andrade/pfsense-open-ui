import { useQuery } from '@tanstack/react-query';
import { fetchAvailableInterfaces, fetchInterfaces } from '@/api/modules/interfaces';

/** Assigned interfaces (`wan`, `lan`, `opt1`...) with their physical port, and physical ports not yet used by a VLAN parent pick. */
export function useInterfaceOptions(enabled: boolean) {
  const assigned = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces, enabled });
  const available = useQuery({ queryKey: ['available-interfaces'], queryFn: fetchAvailableInterfaces, enabled });
  const assignedList = assigned.data ?? [];
  const ports = new Set<string>();
  for (const a of available.data ?? []) {
    const port = typeof a === 'string' ? a : a.port;
    if (port) ports.add(port);
  }
  for (const a of assignedList) if (a.if) ports.add(a.if);
  return {
    assignedIds: assignedList.map((a) => a.id),
    assignedLabels: Object.fromEntries(assignedList.map((a) => [a.id, a.descr || a.id])),
    ports: [...ports],
  };
}
