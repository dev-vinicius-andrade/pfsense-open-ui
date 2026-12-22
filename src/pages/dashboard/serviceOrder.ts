import type { Service } from '@/api/modules/status';

const STATUS_RANK: Record<Service['status'], number> = { stopped: 0, unknown: 1, running: 2 };

/** Problems first: stopped, then unknown, then running; the API order is kept within each group. */
export function sortServicesByAttention(services: readonly Service[]): Service[] {
  return services
    .map((svc, index) => ({ svc, index }))
    .sort((a, b) => STATUS_RANK[a.svc.status] - STATUS_RANK[b.svc.status] || a.index - b.index)
    .map(({ svc }) => svc);
}
