import type { PanelLayout } from '@/layout/types';
import { TypeListPanel } from '../types/TypeListPanel';
import { QINQ_DEF } from '../types/typeDefs';
import { QINQ_PANELS } from '../panels';

export function QinqsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  return <TypeListPanel def={QINQ_DEF} definition={QINQ_PANELS.find((p) => p.id === panelId)} panelId={panelId} layout={layout} />;
}
