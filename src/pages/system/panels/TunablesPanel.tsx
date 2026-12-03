import { Box } from '@mui/material';
import { TunablesTab } from '../TunablesTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface TunablesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function TunablesPanel({ panelId, layout }: TunablesPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showDescription: (resolved.showDescription as boolean) ?? true,
    showType: (resolved.showType as boolean) ?? false,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TunablesTab config={config} />
    </Box>
  );
}