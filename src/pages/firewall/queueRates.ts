import type { QueueStatus } from '@/api/modules/shaper';

export interface QueueSample {
  at: number;
  rows: (QueueStatus & { pps: number | null; bps: number | null })[];
}

/** The firewall gives running totals; rates come from the difference with the previous reading. */
export function queueRates(rows: QueueStatus[], at: number, previous?: QueueSample): QueueSample {
  const seconds = previous ? (at - previous.at) / 1000 : 0;
  return {
    at,
    rows: rows.map((row) => {
      const before = previous?.rows.find((r) => r.interface === row.interface && r.name === row.name);
      // A counter that went down was reset by a filter reload.
      const known = before && seconds > 0 && row.bytes >= before.bytes;
      return {
        ...row,
        pps: known ? Math.max(0, row.packets - before.packets) / seconds : null,
        bps: known ? ((row.bytes - before.bytes) * 8) / seconds : null,
      };
    }),
  };
}

export function formatBits(bits: number | null): string {
  if (bits === null) return '-';
  if (bits < 1_000_000) return `${Math.round(bits / 1000)} Kbps`;
  if (bits < 1_000_000_000) return `${(bits / 1_000_000).toFixed(2)} Mbps`;
  return `${(bits / 1_000_000_000).toFixed(2)} Gbps`;
}
