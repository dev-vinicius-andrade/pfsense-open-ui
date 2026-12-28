import { Box } from '@mui/material';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { AutoConfigBackupTab } from '../AutoConfigBackupTab';
import { SYSTEM_PANELS } from '../panels';

export function AutoConfigBackupPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};

  const config = {
    showSettings: (resolved.showSettings as boolean) ?? true,
    showBackupNow: (resolved.showBackupNow as boolean) ?? true,
    showDeviceKey: (resolved.showDeviceKey as boolean) ?? true,
    showBackups: (resolved.showBackups as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <AutoConfigBackupTab config={config} />
    </Box>
  );
}
