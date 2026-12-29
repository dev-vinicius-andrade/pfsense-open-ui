import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { STATUS_PANELS } from '../panels';
import { CaptivePortalStatusView } from '../captivePortalSection';
import { CarpStatus, FilterReload, LogSettings, NtpStatusView, ResolverStatusView } from '../sections';
import { IpsecTablesView, PackageLogsView, WirelessView } from '../systemSections';
import { IpsecStatus, OpenVpnStatus, WireGuardStatus } from '../vpnSections';

interface Props {
  panelId: string;
  layout?: PanelLayout;
}

/** Each panel resolves its schema and hands the flags (all booleans here) to its view. */
function render({ panelId, layout }: Props, view: (flag: (key: string, fallback: boolean) => boolean) => ReactNode) {
  const definition = STATUS_PANELS.find((p) => p.id === panelId);
  const resolved: Record<string, unknown> = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      {view((key, fallback) => (resolved[key] as boolean) ?? fallback)}
    </Box>
  );
}

export const CarpPanel = (props: Props) => render(props, (f) => <CarpStatus showSync={f('showSync', true)} dense={f('compactMode', false)} />);
export const OpenVpnStatusPanel = (props: Props) => render(props, (f) => <OpenVpnStatus showRoutes={f('showRoutes', true)} dense={f('compactMode', false)} />);
export const IpsecStatusPanel = (props: Props) => render(props, (f) => <IpsecStatus showChildren={f('showChildren', true)} dense={f('compactMode', false)} />);
export const WireGuardStatusPanel = (props: Props) => render(props, (f) => <WireGuardStatus showKeys={f('showKeys', true)} dense={f('compactMode', false)} />);
export const NtpStatusPanel = (props: Props) => render(props, (f) => <NtpStatusView dense={f('compactMode', false)} />);
export const ResolverStatusPanel = (props: Props) => render(props, (f) => <ResolverStatusView dense={f('compactMode', false)} />);
export const FilterReloadPanel = (props: Props) => render(props, (f) => <FilterReload showSync={f('showSync', true)} />);
export const LogSettingsPanel = (props: Props) => render(props, (f) => <LogSettings showRemote={f('showRemote', true)} />);
export const CaptivePortalStatusPanel = (props: Props) => render(props, (f) => <CaptivePortalStatusView showMac={f('showMac', true)} showTraffic={f('showTraffic', true)} dense={f('compactMode', false)} />);
export const IpsecTablesPanel = (props: Props) => render(props, (f) => <IpsecTablesView showLeases={f('showLeases', true)} showSad={f('showSad', true)} showSpd={f('showSpd', true)} dense={f('compactMode', false)} />);
export const WirelessStatusPanel = (props: Props) => render(props, (f) => <WirelessView dense={f('compactMode', false)} />);
export function PackageLogsPanel({ panelId, layout }: Props) {
  const definition = STATUS_PANELS.find((p) => p.id === panelId);
  const resolved: Record<string, unknown> = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <PackageLogsView lines={Number(resolved.lines ?? 500)} />
    </Box>
  );
}
