import { Box } from '@mui/material';
import { DnsResolverTab } from '../DnsResolverTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface DnsResolverPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function DnsResolverPanel({ panelId, layout }: DnsResolverPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showHostOverrides: (resolved.showHostOverrides as boolean) ?? true,
    showDomainOverrides: (resolved.showDomainOverrides as boolean) ?? false,
    showAccessLists: (resolved.showAccessLists as boolean) ?? false,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DnsResolverTab config={config} />
    </Box>
  );
}