import { Box } from '@mui/material';
import { CertificatesTab } from '../CertificatesTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface CertificatesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function CertificatesPanel({ panelId, layout }: CertificatesPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showAuthorities: (resolved.showAuthorities as boolean) ?? true,
    showRevocation: (resolved.showRevocation as boolean) ?? true,
    showCertificates: (resolved.showCertificates as boolean) ?? true,
    showExpiration: (resolved.showExpiration as boolean) ?? true,
    showIssuer: (resolved.showIssuer as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <CertificatesTab config={config} />
    </Box>
  );
}