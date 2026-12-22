import { lazy, Suspense } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { PanelErrorBoundary } from './core/PanelErrorBoundary';
import { withSourceContext } from './core/withSourceContext';
import type { PanelDefinition, PanelLayout } from './types';

/** What a panel instance renders; panelInstanceComponents.ts wraps these per instance source. */

/**
 * The built-in panel `source`, as a copy. The source component receives its own panel id (so its
 * `PANELS.find((p) => p.id === panelId)` lookup works) and the instance's layout (so the
 * instance's own componentConfig applies). When `sourcePageId` registered a panel context, the
 * copy gets its own provider (see withSourceContext), so panels that read page context work anywhere.
 */
export function BuiltinInstanceView({
  source,
  sourcePageId,
  layout,
}: {
  source: PanelDefinition;
  sourcePageId?: string;
  layout?: PanelLayout;
}) {
  const Source = source.component;
  return (
    <PanelErrorBoundary fallbackMessage={`"${source.title}" failed to render.`}>
      {withSourceContext(
        sourcePageId,
        // @ts-expect-error layout is passed for panels that accept it to read componentConfig
        <Source panelId={source.id} layout={layout} />,
      )}
    </PanelErrorBoundary>
  );
}

// Loaded on first use, so the layout code does not pull the widget renderers into its chunk.
const CustomWidgetContent = lazy(() =>
  import('@/pages/dashboard/CustomWidgetContent').then((m) => ({ default: m.CustomWidgetContent })),
);

/**
 * The custom widget `widgetId` from config, or a "Widget removed" placeholder when it no longer
 * exists. Reads the widget at render time, so edits in Settings show up immediately.
 */
export function CustomWidgetInstanceView({ widgetId }: { widgetId: string }) {
  const widget = useConfigStore((s) => s.config.dashboard.customWidgets?.find((w) => w.id === widgetId));
  if (!widget) {
    return (
      <Box sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 0.5 }}>
        <Typography variant="subtitle2" component="p">
          Widget removed
        </Typography>
        <Typography variant="body2" color="text.secondary">
          This custom widget no longer exists in UI Preferences &gt; Custom Widgets.
        </Typography>
      </Box>
    );
  }
  return (
    <PanelErrorBoundary fallbackMessage={`"${widget.title}" failed to render.`}>
      <Suspense
        fallback={
          <Box sx={{ p: 1, height: '100%' }}>
            <Skeleton variant="text" width="60%" />
          </Box>
        }
      >
        <CustomWidgetContent widget={widget} />
      </Suspense>
    </PanelErrorBoundary>
  );
}
