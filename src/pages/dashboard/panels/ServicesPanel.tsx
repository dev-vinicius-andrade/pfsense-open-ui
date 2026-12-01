import { Box } from '@mui/material';
import { ServicesSection } from '../ServicesSection';
import type { ServicesConfig } from '../ServicesSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface ServicesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function ServicesPanel({ panelId, layout }: ServicesPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config: ServicesConfig = {
    layout: resolved.layout === 'grid' ? 'grid' : 'list',
    showDescription: (resolved.showDescription as boolean) ?? true,
    showStatusIcon: (resolved.showStatusIcon as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <ServicesSection config={config} />
    </Box>
  );
}