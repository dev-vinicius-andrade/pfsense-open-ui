import { Box } from '@mui/material';
import { HeroStatsSection } from '../HeroStatsSection';
import { HERO_STATS_DEFAULT_CONFIG, type HeroStatsConfig } from '../heroMetrics';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface HeroStatsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function HeroStatsPanel({ panelId, layout }: HeroStatsPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const d = HERO_STATS_DEFAULT_CONFIG;
  const config: HeroStatsConfig = {
    showStates: (resolved.showStates as boolean) ?? d.showStates,
    showUptime: (resolved.showUptime as boolean) ?? d.showUptime,
    showCpu: (resolved.showCpu as boolean) ?? d.showCpu,
    showMemory: (resolved.showMemory as boolean) ?? d.showMemory,
    showDisk: (resolved.showDisk as boolean) ?? d.showDisk,
    showLoad: (resolved.showLoad as boolean) ?? d.showLoad,
    tileSize: resolved.tileSize === 'compact' ? 'compact' : resolved.tileSize === 'large' ? 'large' : d.tileSize,
    showSparklines: (resolved.showSparklines as boolean) ?? d.showSparklines,
  };

  return (
    <Box data-panel-id={panelId}>
      <HeroStatsSection config={config} />
    </Box>
  );
}
