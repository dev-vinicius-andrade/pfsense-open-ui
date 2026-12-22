import { useQuery } from '@tanstack/react-query';
import { fetchGateways, fetchServices, fetchSystemStatus } from '@/api/modules/status';
import { evaluateHealth, type HealthSummary } from './evaluateHealth';
import { useRecordSystemHistory } from './systemHistory';

const REFRESH_MS = 30_000;

/**
 * Shares query keys with the dashboard panels, so it adds no extra requests. Also feeds the CPU and
 * memory history (sparklines) while the header chip is mounted, so history builds on every page.
 */
export function useSystemHealth(): HealthSummary {
  const system = useQuery({ queryKey: ['system-status'], queryFn: fetchSystemStatus, refetchInterval: REFRESH_MS });
  const gateways = useQuery({ queryKey: ['gateways'], queryFn: fetchGateways, refetchInterval: REFRESH_MS });
  const services = useQuery({ queryKey: ['services'], queryFn: fetchServices, refetchInterval: REFRESH_MS });
  useRecordSystemHistory(system.data, system.dataUpdatedAt);
  return evaluateHealth({ system: system.data, gateways: gateways.data, services: services.data });
}
