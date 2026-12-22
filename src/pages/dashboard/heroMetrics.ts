import { DISK_CRIT, DISK_WARN, MEMORY_CRIT, MEMORY_WARN } from '@/health/evaluateHealth';

export type BandLevel = 'normal' | 'warning' | 'critical';

export interface Bands {
  warn: number;
  crit: number;
}

/** CPU is load-average based and spiky; these bands only colour the tile, Health ignores CPU. */
export const CPU_BANDS: Bands = { warn: 70, crit: 90 };
/** Same thresholds as the Health verdict, so the tile and the banner never disagree. */
export const MEMORY_BANDS: Bands = { warn: MEMORY_WARN, crit: MEMORY_CRIT };
export const DISK_BANDS: Bands = { warn: DISK_WARN, crit: DISK_CRIT };
export const STATES_BANDS: Bands = { warn: 70, crit: 90 };

export function bandLevel(value: number, bands: Bands): BandLevel {
  if (value >= bands.crit) return 'critical';
  if (value >= bands.warn) return 'warning';
  return 'normal';
}

export function bandsText({ warn, crit }: Bands): string {
  return `Under ${warn}% normal, ${warn}–${crit}% warning, ${crit}% and over critical.`;
}

export const BAND_LABEL: Record<BandLevel, string> = {
  normal: 'Normal',
  warning: 'High',
  critical: 'Critical',
};

export const BAND_COLOR: Record<BandLevel, 'success' | 'warning' | 'error'> = {
  normal: 'success',
  warning: 'warning',
  critical: 'error',
};

/** Uptime as one big number plus the remainder: { value: '3', unit: 'days', rest: '4 h 12 min' }. */
export function splitUptime(seconds: number): { value: string; unit: string; rest: string } {
  const s = Math.max(0, Math.floor(seconds));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days > 0) return { value: String(days), unit: days === 1 ? 'day' : 'days', rest: `${hours} h ${minutes} min` };
  if (hours > 0) return { value: String(hours), unit: 'h', rest: `${minutes} min` };
  return { value: String(minutes), unit: 'min', rest: '' };
}

/** 950 -> "950", 12_345 -> "12.3K", 2_000_000 -> "2M". */
export function compactNumber(n: number): string {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** "45 s" or "12 min": how far back a series reaches. */
export function formatSpan(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 90) return `${seconds} s`;
  return `${Math.round(seconds / 60)} min`;
}

export type HeroTileSize = 'compact' | 'large';

export interface HeroStatsConfig {
  showStates: boolean;
  showUptime: boolean;
  showCpu: boolean;
  showMemory: boolean;
  showDisk: boolean;
  showLoad: boolean;
  tileSize: HeroTileSize;
  showSparklines: boolean;
}

export const HERO_STATS_DEFAULT_CONFIG: HeroStatsConfig = {
  showStates: true,
  showUptime: true,
  showCpu: true,
  showMemory: true,
  showDisk: true,
  showLoad: false,
  tileSize: 'large',
  showSparklines: true,
};
