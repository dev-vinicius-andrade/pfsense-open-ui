import { useQuery } from '@tanstack/react-query';
import { fetchInterfaces } from '@/api/modules/interfaces';
import type { Option } from './fields';

export function useInterfaceOptions(): Option[] {
  const { data } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
  return (data ?? []).map((i) => [i.id, i.descr || i.id]);
}
