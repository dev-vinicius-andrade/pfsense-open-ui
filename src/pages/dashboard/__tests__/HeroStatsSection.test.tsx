import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/api/modules/status', () => ({
  fetchSystemStatus: vi.fn(),
  fetchStateTableSize: vi.fn(),
}));

import { fetchStateTableSize, fetchSystemStatus, type SystemStatus } from '@/api/modules/status';
import { HeroStatsSection } from '../HeroStatsSection';
import { HERO_STATS_DEFAULT_CONFIG, type HeroStatsConfig } from '../heroMetrics';
import { bandLevel, bandsText, CPU_BANDS, MEMORY_BANDS, splitUptime, compactNumber } from '../heroMetrics';
import { getMetricHistory, recordMetricSample, resetMetricHistory } from '@/lib/metricHistory';
import { SYSTEM_METRIC_KEYS } from '@/health/systemHistory';

const status: SystemStatus = {
  cpu_usage: 100,
  memory_usage: 88,
  disk_usage: 41,
  uptime: 3 * 86400 + 4 * 3600 + 12 * 60,
  load_average: [4.2, 3.1, 2.05],
  cpu_count: 4,
};

function renderHero(config: Partial<HeroStatsConfig> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HeroStatsSection config={{ ...HERO_STATS_DEFAULT_CONFIG, ...config }} />
    </QueryClientProvider>,
  );
}

const tile = (name: string) => screen.findByRole('group', { name });

describe('heroMetrics', () => {
  it('bands values into normal / warning / critical at the thresholds', () => {
    expect(bandLevel(69.9, CPU_BANDS)).toBe('normal');
    expect(bandLevel(70, CPU_BANDS)).toBe('warning');
    expect(bandLevel(90, CPU_BANDS)).toBe('critical');
    expect(bandLevel(84, MEMORY_BANDS)).toBe('normal');
    expect(bandLevel(85, MEMORY_BANDS)).toBe('warning');
    expect(bandsText(CPU_BANDS)).toBe('Under 70% normal, 70–90% warning, 90% and over critical.');
  });

  it('splits uptime and compacts big numbers', () => {
    expect(splitUptime(status.uptime)).toEqual({ value: '3', unit: 'days', rest: '4 h 12 min' });
    expect(splitUptime(5400)).toEqual({ value: '1', unit: 'h', rest: '30 min' });
    expect(splitUptime(59)).toEqual({ value: '0', unit: 'min', rest: '' });
    expect(compactNumber(950)).toBe('950');
    expect(compactNumber(12_345)).toBe('12.3K');
  });
});

describe('HeroStatsSection', () => {
  beforeEach(() => {
    resetMetricHistory();
    vi.mocked(fetchSystemStatus).mockReset().mockResolvedValue(status);
    vi.mocked(fetchStateTableSize).mockReset().mockResolvedValue({ count: 12_345, max: 400_000, usage_percent: 3.09 });
  });

  it('renders one big number per default tile with its context', async () => {
    renderHero();
    const cpu = await tile('CPU');
    expect(within(cpu).getByText('100')).toBeTruthy();
    expect(within(cpu).getByText('1-min load 4.20 on 4 cores')).toBeTruthy();
    expect(within(await tile('Memory')).getByText('88')).toBeTruthy();
    expect(within(await tile('Disk')).getByText('41')).toBeTruthy();
    const uptime = await tile('Uptime');
    expect(within(uptime).getByText('3')).toBeTruthy();
    expect(within(uptime).getByText('days')).toBeTruthy();
    const states = await tile('States');
    expect(await within(states).findByText('12.3K')).toBeTruthy();
    expect(within(states).getByText('of 400K max (3.1%)')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Load' })).toBeNull();
  });

  it('states the band in words (not only colour) using the per-metric thresholds', async () => {
    renderHero();
    const cpu = await tile('CPU');
    expect(cpu.getAttribute('data-level')).toBe('critical');
    expect(within(cpu).getByText('Critical')).toBeTruthy();
    const memory = await tile('Memory');
    expect(memory.getAttribute('data-level')).toBe('warning');
    expect(within(memory).getByText('High')).toBeTruthy();
    expect(within(await tile('Disk')).getByText('Normal')).toBeTruthy();
    // Uptime has no thresholds, so no status.
    expect((await tile('Uptime')).getAttribute('data-level')).toBeNull();
  });

  it('explains the colour bands on hover, and that Health ignores CPU', async () => {
    renderHero();
    const cpu = await tile('CPU');
    fireEvent.mouseOver(cpu);
    const tip = await screen.findByRole('tooltip', {}, { timeout: 2000 });
    expect(tip.textContent).toContain('Under 70% normal, 70–90% warning, 90% and over critical.');
    expect(tip.textContent).toContain('not judged by Health');
  });

  it('honours the tile toggles', async () => {
    renderHero({ showStates: false, showUptime: false, showDisk: false, showLoad: true });
    expect(await tile('CPU')).toBeTruthy();
    expect(await tile('Memory')).toBeTruthy();
    const load = await tile('Load');
    expect(within(load).getByText('4.20')).toBeTruthy();
    expect(within(load).getByText('5 min 3.10 · 15 min 2.05')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'States' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Uptime' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Disk' })).toBeNull();
    expect(fetchStateTableSize).not.toHaveBeenCalled();
  });

  it('says so when every tile is off', () => {
    renderHero({ showStates: false, showUptime: false, showCpu: false, showMemory: false, showDisk: false, showLoad: false });
    expect(screen.getByText(/No tiles selected/)).toBeTruthy();
  });

  it('records the fetch into the history and draws sparklines once there are two samples', async () => {
    recordMetricSample(SYSTEM_METRIC_KEYS.cpu, 1, 40);
    recordMetricSample(SYSTEM_METRIC_KEYS.memory, 1, 80);
    renderHero();
    const cpu = await tile('CPU');
    expect(await within(cpu).findByRole('img', { name: /^CPU over the last/ })).toBeTruthy();
    expect(getMetricHistory(SYSTEM_METRIC_KEYS.cpu).map((s) => s.v)).toEqual([40, 100]);
    expect(within(await tile('Memory')).getByText(/^Peak 88% in the last/)).toBeTruthy();
  });

  it('shows "Collecting history" with one sample and no sparkline when turned off', async () => {
    const { unmount } = renderHero();
    expect(await within(await tile('CPU')).findByText('Collecting history…')).toBeTruthy();
    unmount();
    renderHero({ showSparklines: false });
    const cpu = await tile('CPU');
    expect(within(cpu).queryByText('Collecting history…')).toBeNull();
    expect(within(cpu).queryByRole('img')).toBeNull();
  });
});
