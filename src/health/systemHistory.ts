import type { SystemStatus } from '@/api/modules/status';
import { useRecordMetric } from '@/lib/metricHistory';

/** Metric-history keys for the `['system-status']` feed. */
export const SYSTEM_METRIC_KEYS = {
  cpu: 'system.cpu',
  memory: 'system.memory',
} as const;

/**
 * Feeds the CPU and memory history from a `['system-status']` query result. Safe to call from
 * several components: one fetch (same `dataUpdatedAt`) is recorded once.
 */
export function useRecordSystemHistory(system: SystemStatus | undefined, dataUpdatedAt: number): void {
  const fetchedAt = system ? dataUpdatedAt : 0;
  useRecordMetric(SYSTEM_METRIC_KEYS.cpu, fetchedAt, system?.cpu_usage);
  useRecordMetric(SYSTEM_METRIC_KEYS.memory, fetchedAt, system?.memory_usage);
}
