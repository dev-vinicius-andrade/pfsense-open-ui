import { useQuery } from '@tanstack/react-query';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { fetchVirtualIps } from '@/api/modules/nat';
import { builtinAddressOptions, type AddressChoices, type AddressOption } from '@/utils/filterAddress';

/** The built-in choices of one address field, plus the virtual IPs where a single address is meant. */
export function useAddressOptions(choices: AddressChoices & { virtualIps?: boolean }): AddressOption[] {
  const { data: interfaces } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
  const { data: virtualIps } = useQuery({ queryKey: ['virtual-ips'], queryFn: fetchVirtualIps, enabled: !!choices.virtualIps });
  return [
    ...builtinAddressOptions(Array.isArray(interfaces) ? interfaces : [], choices),
    ...(choices.virtualIps ? (virtualIps ?? []).map((v) => ({ value: v.subnet, label: v.descr || 'Virtual IP' })) : []),
  ];
}
