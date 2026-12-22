import type { Gateway, Service, SystemStatus } from '@/api/modules/status';

export type HealthLevel = 'ok' | 'warning' | 'critical' | 'unknown';

export interface HealthIssue {
  id: string;
  level: 'warning' | 'critical';
  title: string;
  detail: string;
  /** In-app route that explains or fixes the issue. */
  to: string;
}

export interface HealthInput {
  system?: SystemStatus;
  gateways?: Gateway[];
  services?: Service[];
}

export interface HealthSummary {
  level: HealthLevel;
  issues: HealthIssue[];
  gateways: { up: number; total: number };
  services: { running: number; total: number };
  /** Source names that have not loaded yet. */
  pending: string[];
}

export const MEMORY_WARN = 85;
export const MEMORY_CRIT = 95;
export const DISK_WARN = 85;
export const DISK_CRIT = 95;

/**
 * Decide the overall verdict from the raw status feeds. CPU is deliberately not
 * a rule: it is derived from a 1-minute load average, which spikes briefly and
 * would flap the verdict. It is shown on the dashboard, not judged here.
 */
export function evaluateHealth({ system, gateways, services }: HealthInput): HealthSummary {
  const issues: HealthIssue[] = [];
  const pending: string[] = [];

  if (!system) pending.push('system');
  else {
    const check = (value: number, warn: number, crit: number, id: string, label: string) => {
      if (value >= crit) {
        issues.push({ id, level: 'critical', title: `${label} almost full`, detail: `${label} at ${Math.round(value)}%`, to: '/system' });
      } else if (value >= warn) {
        issues.push({ id, level: 'warning', title: `${label} high`, detail: `${label} at ${Math.round(value)}%`, to: '/system' });
      }
    };
    check(system.memory_usage, MEMORY_WARN, MEMORY_CRIT, 'memory', 'Memory');
    check(system.disk_usage, DISK_WARN, DISK_CRIT, 'disk', 'Disk');
  }

  if (!gateways) pending.push('gateways');
  else {
    for (const gw of gateways) {
      if (gw.status === 'offline') {
        issues.push({ id: `gw-${gw.name}`, level: 'critical', title: `Gateway ${gw.name} is down`, detail: gw.address || 'no address', to: '/monitoring' });
      } else if (gw.status === 'warning') {
        issues.push({ id: `gw-${gw.name}`, level: 'warning', title: `Gateway ${gw.name} degraded`, detail: `${gw.latency} ms, ${gw.loss}% loss`, to: '/monitoring' });
      }
    }
  }

  if (!services) pending.push('services');
  else {
    for (const svc of services) {
      if (svc.status === 'stopped') {
        issues.push({ id: `svc-${svc.name}`, level: 'warning', title: `${svc.name} is stopped`, detail: svc.description || 'service not running', to: '/services' });
      }
    }
  }

  const critical = issues.some((i) => i.level === 'critical');
  const level: HealthLevel = critical
    ? 'critical'
    : issues.length > 0
      ? 'warning'
      : pending.length === 3
        ? 'unknown'
        : 'ok';

  return {
    level,
    issues,
    gateways: { up: gateways?.filter((g) => g.status === 'online').length ?? 0, total: gateways?.length ?? 0 },
    services: { running: services?.filter((s) => s.status === 'running').length ?? 0, total: services?.length ?? 0 },
    pending,
  };
}
