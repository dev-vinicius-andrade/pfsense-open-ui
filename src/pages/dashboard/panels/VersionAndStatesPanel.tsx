import { Box } from '@mui/material';
import { VersionAndStatesSection } from '../VersionAndStatesSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface VersionAndStatesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function VersionAndStatesPanel({ panelId, layout }: VersionAndStatesPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showVersion: (resolved.showVersion as boolean) ?? true,
    showPlatform: (resolved.showPlatform as boolean) ?? true,
    showBuildDate: (resolved.showBuildDate as boolean) ?? true,
    showStateTable: (resolved.showStateTable as boolean) ?? true,
    stateTableStyle: (resolved.stateTableStyle as 'bar' | 'text') ?? 'bar',
  };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <VersionAndStatesSection config={config} />
    </Box>
  );
}