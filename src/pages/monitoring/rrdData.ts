/** Turns the series of `status/graphs` into what the chart and its summary table need. */
import type { GraphSeries } from '@/api/modules/openuiSystem';

const UNITS: Record<string, string> = {
  traffic: 'b/s', packets: 'pps', states: 'cps', quality: 'ms', processor: '%', sensors: '°C', memory: '%',
  wireless: 'dBi', mbuf: '', dhcpd: '', ntpd: '', vpnusers: '', queues: 'b/s', queuedrops: 'drops', cellular: 'dB',
};

export function seriesUnit({ name, category }: Pick<GraphSeries, 'name' | 'category'>): string {
  if (name === 'loss') return '%';
  if (['processes', 'pfstates', 'pfnat', 'srcip', 'dstip'].includes(name)) return '';
  if (['offset', 'sjit', 'cjit', 'wander', 'disp'].includes(name)) return 'ms';
  return UNITS[category] ?? '';
}

export const seriesKey = (s: GraphSeries) => `${s.database}: ${s.name}`;

/** Sums IPv4 and IPv6, as the stock page's "total" lines do. */
export function withTotals(series: GraphSeries[]): GraphSeries[] {
  const totals: GraphSeries[] = [];
  for (const v4 of series) {
    if (v4.name !== 'inpass' && v4.name !== 'outpass') continue;
    const v6 = series.find((s) => s.database === v4.database && s.name === `${v4.name}6`);
    if (!v6) continue;
    const other = new Map(v6.values);
    totals.push({ ...v4, name: `${v4.name} total`, values: v4.values.map(([t, v]) => [t, v === null ? null : v + (other.get(t) ?? 0)]) });
  }
  return [...series, ...totals];
}

/** One row per timestamp, one column per series; `invert` draws outbound traffic and packet loss downwards. */
export function chartRows(series: GraphSeries[], invert: boolean): Record<string, number | null>[] {
  const rows = new Map<number, Record<string, number | null>>();
  for (const s of series) {
    const sign = invert && /^(out|loss)/.test(s.name) ? -1 : 1;
    for (const [time, value] of s.values) {
      const row = rows.get(time) ?? { time: time * 1000 };
      row[seriesKey(s)] = value === null ? null : value * sign;
      rows.set(time, row);
    }
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row);
}

export function summarize(values: GraphSeries['values']) {
  const known = values.map(([, v]) => v).filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (known.length === 0) return null;
  return {
    min: known[0],
    avg: known.reduce((a, b) => a + b, 0) / known.length,
    max: known[known.length - 1],
    p95: known[Math.ceil(known.length * 0.95) - 1],
  };
}

export function formatValue(value: number): string {
  const size = Math.abs(value);
  for (const [limit, suffix] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k']] as const) {
    if (size >= limit) return `${(value / limit).toFixed(2)}${suffix}`;
  }
  return String(Math.round(value * 100) / 100);
}
