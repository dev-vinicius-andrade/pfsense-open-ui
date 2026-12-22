import { Suspense, useId, useState } from 'react';
import { Alert, Box, Skeleton, Tab, Tabs, Typography } from '@mui/material';
import type { PanelLayout } from '../types';
import type { TabContainerConfig } from '../contracts';
import { CORE_PANELS } from './corePanels';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { resolvePanelRef } from './resolvePanelRef';
import { withSourceContext } from './withSourceContext';
import {
  describeTabRefProblem,
  isVerticalOrientation,
  resolveTabContainerConfig,
  type ContainerTab,
  type TabOrientation,
} from './tabContainerConfig';

const FLEX_DIRECTION: Record<TabOrientation, 'row' | 'row-reverse' | 'column' | 'column-reverse'> = {
  top: 'column',
  bottom: 'column-reverse',
  left: 'row',
  right: 'row-reverse',
};

function tabLabel(tab: ContainerTab): string {
  return tab.label.trim() || resolvePanelRef(tab.panelRef)?.definition.title || tab.panelRef;
}

function ChildSkeleton() {
  return (
    <Box sx={{ p: 2 }}>
      <Skeleton variant="text" width="60%" />
      <Skeleton variant="rectangular" height={100} sx={{ mt: 1 }} />
    </Box>
  );
}

function TabChild({ panelRef }: { panelRef: string }) {
  const problem = describeTabRefProblem(panelRef);
  if (problem) return <Alert severity="warning">{problem}</Alert>;

  const entry = resolvePanelRef(panelRef);
  if (!entry) {
    return (
      <Alert severity="warning">
        {`Panel "${panelRef}" is not available. Its page may not be loaded, or the panel was removed.`}
      </Alert>
    );
  }

  const Child = entry.definition.component;
  return (
    <PanelErrorBoundary fallbackMessage={`"${entry.definition.title}" failed to render.`}>
      <Suspense fallback={<ChildSkeleton />}>
        {/* Each tab gets its own copy of the source page's context (if it registered one). */}
        {withSourceContext(entry.sourcePageId, <Child panelId={entry.definition.id} />)}
      </Suspense>
    </PanelErrorBoundary>
  );
}

function EmptyHint() {
  return (
    <Box sx={{ p: 2, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Typography variant="body2" color="text.secondary" align="center">
        No tabs yet. Enter edit mode, select this panel and add panels in the Tab Container settings.
      </Typography>
    </Box>
  );
}

export function TabContainerView({ config }: { config: TabContainerConfig }) {
  const baseId = useId();
  const [selectedId, setSelectedId] = useState<string>();

  if (config.tabs.length === 0) return <EmptyHint />;

  const active = config.tabs.find((tab) => tab.id === selectedId) ?? config.tabs[0];
  const { orientation } = config;
  const vertical = isVerticalOrientation(orientation);

  return (
    <Box sx={{ display: 'flex', flexDirection: FLEX_DIRECTION[orientation], height: '100%', minHeight: 0 }}>
      <Tabs
        orientation={vertical ? 'vertical' : 'horizontal'}
        value={active.id}
        onChange={(_, value: string) => setSelectedId(value)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Tab container"
        sx={{
          flexShrink: 0,
          borderColor: 'divider',
          borderTop: orientation === 'bottom' ? 1 : 0,
          borderBottom: orientation === 'top' ? 1 : 0,
          borderLeft: orientation === 'right' ? 1 : 0,
          borderRight: orientation === 'left' ? 1 : 0,
        }}
      >
        {config.tabs.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            label={tabLabel(tab)}
            id={`${baseId}-tab-${tab.id}`}
            aria-controls={`${baseId}-panel-${tab.id}`}
          />
        ))}
      </Tabs>
      <Box
        role="tabpanel"
        id={`${baseId}-panel-${active.id}`}
        aria-labelledby={`${baseId}-tab-${active.id}`}
        sx={{ flexGrow: 1, minWidth: 0, minHeight: 0, overflow: 'auto', p: 1 }}
      >
        <TabChild key={active.id} panelRef={active.panelRef} />
      </Box>
    </Box>
  );
}

export function TabContainerPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = CORE_PANELS.find((p) => p.id === panelId);
  const config = resolveTabContainerConfig(panelId, layout, definition);
  return <TabContainerView config={config} />;
}
