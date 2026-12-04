import { Box } from '@mui/material';
import { PackagesTab } from '../PackagesTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface PackagesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function PackagesPanel({ panelId, layout }: PackagesPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showVersion: (resolved.showVersion as boolean) ?? true,
    showCategory: (resolved.showCategory as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <PackagesTab config={config} />
    </Box>
  );
}