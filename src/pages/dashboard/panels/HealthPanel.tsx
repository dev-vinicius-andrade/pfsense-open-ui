import { Box } from '@mui/material';
import { HealthSection } from '../HealthSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface HealthPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function HealthPanel({ panelId, layout }: HealthPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const config = {
    showCounts: (resolved.showCounts as boolean) ?? true,
    showIssues: (resolved.showIssues as boolean) ?? true,
  };
  return (
    <Box data-panel-id={panelId}>
      <HealthSection config={config} />
    </Box>
  );
}
