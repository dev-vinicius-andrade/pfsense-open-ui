import React, { Suspense, useMemo, useState } from 'react';
import { Box, Tabs, Tab, CircularProgress, Alert, AlertTitle } from '@mui/material';
import type { PanelLayout } from '../types';
import { resolveComponentConfig } from '../resolveComponentConfig';
import { TAB_CONTAINER_REF } from '../contracts';
import type { TabContainerConfig } from '../contracts';
import { createDefaultTabContainerConfig } from './tabContainerConfig';
import { resolvePanelRef } from './resolvePanelRef';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { CORE_PANELS } from './corePanels';

interface TabContainerPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

/** Maps orientation to MUI Tabs orientation prop. */
function toMuiOrientation(orientation: TabContainerConfig['orientation']): 'horizontal' | 'vertical' {
  return orientation === 'left' || orientation === 'right' ? 'vertical' : 'horizontal';
}

export const TabContainerPanel = React.memo(function TabContainerPanel({
  panelId,
  layout,
}: TabContainerPanelProps) {
  const definition = CORE_PANELS.find((p) => p.id === 'tab-container');
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config: TabContainerConfig = {
    orientation: (resolved.orientation as TabContainerConfig['orientation']) ?? layout?.tabOrientation ?? 'left',
    tabs: (resolved.tabs as TabContainerConfig['tabs']) ?? createDefaultTabContainerConfig().tabs,
  };

  const [activeTabId, setActiveTabId] = useState<string>(config.tabs[0]?.id ?? '');

  const activeTab = useMemo(
    () => config.tabs.find((t) => t.id === activeTabId) ?? config.tabs[0],
    [config.tabs, activeTabId],
  );

  const handleTabChange = (_: React.SyntheticEvent, value: string) => {
    setActiveTabId(value);
  };

  if (config.tabs.length === 0) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Alert severity="info" variant="outlined">
          <AlertTitle>No tabs configured</AlertTitle>
          Add tabs in edit mode to display panels inside this container.
        </Alert>
      </Box>
    );
  }

  const isVertical = config.orientation === 'left' || config.orientation === 'right';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isVertical ? 'row' : 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <Tabs
        value={activeTab?.id ?? ''}
        onChange={handleTabChange}
        orientation={toMuiOrientation(config.orientation)}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Tab container navigation"
        sx={{
          flexShrink: 0,
          ...(config.orientation === 'bottom' ? { order: 1 } : {}),
          ...(config.orientation === 'right' ? { order: 1 } : {}),
        }}
      >
        {config.tabs.map((tab) => (
          <Tab key={tab.id} label={tab.label} value={tab.id} />
        ))}
      </Tabs>

      <Box sx={{ flexGrow: 1, overflow: 'auto', minHeight: 0, minWidth: 0 }}>
        {activeTab ? (
          <PanelErrorBoundary key={activeTab.panelRef} panelRef={activeTab.panelRef}>
            <Suspense
              fallback={
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                  <CircularProgress size={24} />
                </Box>
              }
            >
              <TabChildRenderer panelRef={activeTab.panelRef} panelId={panelId} />
            </Suspense>
          </PanelErrorBoundary>
        ) : null}
      </Box>
    </Box>
  );
});

/** Resolves and renders a single child panel by its catalog ref. */
function TabChildRenderer({ panelRef, panelId }: { panelRef: string; panelId: string }) {
  const resolved = resolvePanelRef(panelRef);

  if (!resolved) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="warning" variant="outlined">
          <AlertTitle>Unknown panel reference</AlertTitle>
          The panel <code>{panelRef}</code> could not be found. It may have been removed or renamed.
        </Alert>
      </Box>
    );
  }

  // Prevent self-nesting at render time as a safety net
  if (panelRef === TAB_CONTAINER_REF) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error" variant="outlined">
          <AlertTitle>Nesting not allowed</AlertTitle>
          A Tab Container cannot contain itself.
        </Alert>
      </Box>
    );
  }

  const ChildComponent = resolved.definition.component;
  return <ChildComponent panelId={`${panelId}__${panelRef}`} />;
}