import { Box } from '@mui/material';
import { InterfacesSection } from '../InterfacesSection';
import type { InterfacesConfig } from '../InterfacesSection';
import { INTERFACES_DEFAULT_CONFIG } from '../InterfacesSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { DASHBOARD_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface InterfacesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function InterfacesPanel({ panelId, layout }: InterfacesPanelProps) {
  const definition = DASHBOARD_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config: InterfacesConfig = {
    layout: (resolved.layout as 'cards' | 'table') ?? INTERFACES_DEFAULT_CONFIG.layout,
    showInOut: (resolved.showInOut as boolean) ?? INTERFACES_DEFAULT_CONFIG.showInOut,
    showIp: (resolved.showIp as boolean) ?? INTERFACES_DEFAULT_CONFIG.showIp,
    showStatus: (resolved.showStatus as boolean) ?? INTERFACES_DEFAULT_CONFIG.showStatus,
  };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <InterfacesSection config={config} />
    </Box>
  );
}