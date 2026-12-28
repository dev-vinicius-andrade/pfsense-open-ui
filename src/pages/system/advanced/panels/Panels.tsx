import type { ReactNode } from 'react';
import { Alert, Box } from '@mui/material';
import { ADVANCED_PANELS } from '../../advancedPanels';
import { AdvancedSection } from '../AdvancedSection';
import { ADMIN_FIELDS, MISC_FIELDS, NETWORK_FIELDS, firewallFields } from '../advancedFields';
import { ApiKeysSection } from '../ApiKeysSection';
import { AuthServersSection } from '../AuthServersSection';
import { HaSyncSection } from '../HaSyncSection';
import { NotificationsSection } from '../NotificationsSection';
import { useInterfaceOptions } from '../useInterfaceOptions';
import { WebGuiSection } from '../WebGuiSection';
import { usePanelConfig, type SettingsPanelProps } from './usePanelConfig';

function Frame({ panelId, children }: { panelId: string; children: ReactNode }) {
  return <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto', p: 1 }}>{children}</Box>;
}

function useShowHelp(props: SettingsPanelProps) {
  return (usePanelConfig(ADVANCED_PANELS, props).showHelp as boolean) ?? true;
}

export function WebGuiPanel(props: SettingsPanelProps) {
  return <Frame panelId={props.panelId}><WebGuiSection showHelp={useShowHelp(props)} /></Frame>;
}

export function AdminAccessPanel(props: SettingsPanelProps) {
  return (
    <Frame panelId={props.panelId}>
      <AdvancedSection page="admin" fields={ADMIN_FIELDS} showHelp={useShowHelp(props)}>
        <Alert severity="info" sx={{ mb: 2 }}>SSH is set up under Services &gt; SSH.</Alert>
      </AdvancedSection>
    </Frame>
  );
}

export function FirewallNatPanel(props: SettingsPanelProps) {
  const interfaces = useInterfaceOptions();
  return (
    <Frame panelId={props.panelId}>
      <AdvancedSection page="firewall" fields={firewallFields(interfaces)} showHelp={useShowHelp(props)} />
    </Frame>
  );
}

export function NetworkingPanel(props: SettingsPanelProps) {
  return <Frame panelId={props.panelId}><AdvancedSection page="network" fields={NETWORK_FIELDS} showHelp={useShowHelp(props)} /></Frame>;
}

export function MiscellaneousPanel(props: SettingsPanelProps) {
  return <Frame panelId={props.panelId}><AdvancedSection page="misc" fields={MISC_FIELDS} showHelp={useShowHelp(props)} /></Frame>;
}

export function NotificationsPanel(props: SettingsPanelProps) {
  return <Frame panelId={props.panelId}><NotificationsSection showHelp={useShowHelp(props)} /></Frame>;
}

export function HaSyncPanel(props: SettingsPanelProps) {
  return <Frame panelId={props.panelId}><HaSyncSection showHelp={useShowHelp(props)} /></Frame>;
}

export function AuthServersPanel(props: SettingsPanelProps) {
  const config = usePanelConfig(ADVANCED_PANELS, props);
  return (
    <Frame panelId={props.panelId}>
      <AuthServersSection showHelp={(config.showHelp as boolean) ?? true} showHost={(config.showHost as boolean) ?? true} />
    </Frame>
  );
}

export function ApiKeysPanel(props: SettingsPanelProps) {
  const config = usePanelConfig(ADVANCED_PANELS, props);
  return <Frame panelId={props.panelId}><ApiKeysSection showAlgorithm={(config.showAlgorithm as boolean) ?? true} /></Frame>;
}
