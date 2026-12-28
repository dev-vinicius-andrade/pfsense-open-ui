import { Box } from '@mui/material';
import { PatchesTab } from '../PatchesTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

export function PatchesPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <PatchesTab
        showRecommended={(resolved.showRecommended as boolean) ?? true}
        showCustom={(resolved.showCustom as boolean) ?? true}
      />
    </Box>
  );
}
