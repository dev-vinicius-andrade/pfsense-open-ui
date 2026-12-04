import { Box } from '@mui/material';
import { UsersTab } from '../UsersTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface UsersPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function UsersPanel({ panelId, layout }: UsersPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showGroups: (resolved.showGroups as boolean) ?? true,
    showPrivileges: (resolved.showPrivileges as boolean) ?? true,
    showLastLogin: (resolved.showLastLogin as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <UsersTab config={config} />
    </Box>
  );
}