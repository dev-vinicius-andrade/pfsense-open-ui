import type { PanelLayout } from '@/layout/types';
import { TypeListPanel } from '../types/TypeListPanel';
import { CLONE_DEF } from '../types/typeDefs';
import { WIRELESS_PANELS } from '../panels';

export function WirelessClonesPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  return <TypeListPanel def={CLONE_DEF} definition={WIRELESS_PANELS.find((p) => p.id === panelId)} panelId={panelId} layout={layout} />;
}
