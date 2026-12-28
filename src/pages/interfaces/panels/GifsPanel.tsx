import type { PanelLayout } from '@/layout/types';
import { TypeListPanel } from '../types/TypeListPanel';
import { GIF_DEF } from '../types/typeDefs';
import { GIF_PANELS } from '../panels';

export function GifsPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  return <TypeListPanel def={GIF_DEF} definition={GIF_PANELS.find((p) => p.id === panelId)} panelId={panelId} layout={layout} />;
}
