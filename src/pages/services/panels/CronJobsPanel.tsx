import { Box } from '@mui/material';
import { CronJobsTab } from '../CronJobsTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface CronJobsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function CronJobsPanel({ panelId, layout }: CronJobsPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showSchedule: (resolved.showSchedule as boolean) ?? true,
    showUser: (resolved.showUser as boolean) ?? true,
    showCommand: (resolved.showCommand as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <CronJobsTab config={config} />
    </Box>
  );
}