import type { HealthLevel, HealthSummary } from './evaluateHealth';

export function healthColor(level: HealthLevel): 'success' | 'warning' | 'error' | 'default' {
  return level === 'ok' ? 'success' : level === 'warning' ? 'warning' : level === 'critical' ? 'error' : 'default';
}

export function healthLabel(h: HealthSummary): string {
  if (h.level === 'unknown') return 'Checking…';
  if (h.level === 'ok') return 'All healthy';
  const n = h.issues.length;
  return `${n} ${n === 1 ? 'issue' : 'issues'}`;
}
