import { Box } from '@mui/material';
import { L2tpSection } from '../extras/L2tpSection';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { L2TP_PANELS } from '../l2tpPanels';
import type { PanelLayout } from '@/layout/types';

export function L2tpPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = L2TP_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <L2tpSection showUsers={(resolved.showUsers as boolean) ?? true} dense={(resolved.compactMode as boolean) ?? false} />
    </Box>
  );
}
