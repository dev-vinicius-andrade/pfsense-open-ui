import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelDefinition, PanelLayout } from '@/layout/types';

export interface SettingsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function usePanelConfig(definitions: PanelDefinition[], { panelId, layout }: SettingsPanelProps): Record<string, unknown> {
  const definition = definitions.find((p) => p.id === panelId);
  return definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
}
