import type { PanelLayout } from '@/layout/types';
import { TypeListPanel } from '../types/TypeListPanel';
import { PPP_DEF } from '../types/typeDefs';
import { PPPS_PANELS } from '../panels';

export function PppsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  return <TypeListPanel def={PPP_DEF} definition={PPPS_PANELS.find((p) => p.id === panelId)} panelId={panelId} layout={layout} />;
}
