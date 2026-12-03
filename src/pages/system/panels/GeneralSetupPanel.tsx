import { Box } from '@mui/material';
import { GeneralSetupTab } from '../GeneralSetupTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface GeneralSetupPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function GeneralSetupPanel({ panelId, layout }: GeneralSetupPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showHostname: (resolved.showHostname as boolean) ?? true,
    showDomain: (resolved.showDomain as boolean) ?? true,
    showTimezone: (resolved.showTimezone as boolean) ?? true,
    showLanguage: (resolved.showLanguage as boolean) ?? false,
    showWebGUI: (resolved.showWebGUI as boolean) ?? true,
    showDNS: (resolved.showDNS as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <GeneralSetupTab config={config} />
    </Box>
  );
}