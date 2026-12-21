import { useMemo, useState, useCallback } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ComponentConfigEditor } from '@/layout/ComponentConfigEditor';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getAllRegisteredPageIds, getPanelsForPage } from '@/layout/panelRegistry';
import { getPageById } from '@/components/layout/pageRegistry';
import { useConfigStore } from '@/stores/configStore';
import type { PanelDefinition } from '@/layout/types';

interface Entry {
  key: string; // `${pageId}:${panelId}`, the key PanelWrapper reads
  pageId: string;
  pageLabel: string;
  definition: PanelDefinition;
}

/** Every registered panel that exposes configurable options, grouped by page. */
function collectEntries(): Entry[] {
  const entries: Entry[] = [];
  for (const pageId of getAllRegisteredPageIds()) {
    const pageLabel = getPageById(pageId)?.label ?? pageId;
    for (const definition of getPanelsForPage(pageId)) {
      if (!definition.componentConfigSchema?.length) continue;
      entries.push({ key: `${pageId}:${definition.id}`, pageId, pageLabel, definition });
    }
  }
  return entries;
}

function schemaDefaults(definition: PanelDefinition): Record<string, unknown> {
  return Object.fromEntries((definition.componentConfigSchema ?? []).map((f) => [f.key, f.defaultValue]));
}

export function ComponentDefaultsTab() {
  const globals = useConfigStore((s) => s.config.layout.componentConfigs);
  const setComponentDefaults = useConfigStore((s) => s.setComponentDefaults);
  const [query, setQuery] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const entries = useMemo(() => collectEntries(), []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => `${e.pageLabel} ${e.definition.title}`.toLowerCase().includes(q));
  }, [entries, query]);

  const byPage = useMemo(() => {
    const map = new Map<string, { label: string; items: Entry[] }>();
    for (const e of visible) {
      const group = map.get(e.pageId) ?? { label: e.pageLabel, items: [] };
      group.items.push(e);
      map.set(e.pageId, group);
    }
    return [...map.entries()];
  }, [visible]);

  const customizedCount = entries.filter((e) => Object.keys(globals?.[e.key] ?? {}).length > 0).length;

  const handleChange = useCallback(
    (entry: Entry, updates: Record<string, unknown>) => {
      const defaults = schemaDefaults(entry.definition);
      const next = { ...(globals?.[entry.key] ?? {}), ...updates };
      // Keep only values that differ from the built-in default, so "customized" stays accurate.
      const changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== defaults[k]));
      setComponentDefaults(entry.key, changed);
    },
    [globals, setComponentDefaults],
  );

  const resetAll = () => {
    for (const e of entries) if (globals?.[e.key]) setComponentDefaults(e.key, {});
    setConfirmResetAll(false);
  };

  return (
    <Box sx={{ py: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="info">
        These values apply to every instance of a panel that has no setting of its own. A value set on a
        single panel in edit mode always wins. Changes are saved in this browser.
      </Alert>

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        <TextField
          size="small"
          placeholder="Filter panels…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{ htmlInput: { 'aria-label': 'Filter panels' } }}
          sx={{ minWidth: 260 }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          {customizedCount} of {entries.length} panels customized
        </Typography>
        <Button color="error" disabled={customizedCount === 0} onClick={() => setConfirmResetAll(true)}>
          Reset all
        </Button>
      </Box>

      {byPage.length === 0 && <Typography color="text.secondary">No panels match “{query}”.</Typography>}

      {byPage.map(([pageId, group]) => (
        <Box key={pageId}>
          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
            {group.label}
          </Typography>
          {group.items.map((entry) => {
            const stored = globals?.[entry.key] ?? {};
            const custom = Object.keys(stored).length;
            return (
              <Accordion key={entry.key} disableGutters variant="outlined" slotProps={{ transition: { unmountOnExit: true } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography sx={{ flex: 1 }}>{entry.definition.title}</Typography>
                  {custom > 0 && <Chip size="small" color="primary" variant="outlined" label={`${custom} changed`} sx={{ mr: 1 }} />}
                </AccordionSummary>
                <AccordionDetails>
                  <ComponentConfigEditor
                    panelId={entry.definition.id}
                    config={{ ...schemaDefaults(entry.definition), ...stored }}
                    schema={entry.definition.componentConfigSchema ?? []}
                    onConfigChange={(_id, updates) => handleChange(entry, updates)}
                  />
                  <Button
                    size="small"
                    sx={{ mt: 1.5 }}
                    disabled={custom === 0}
                    onClick={() => setComponentDefaults(entry.key, {})}
                  >
                    Reset to built-in defaults
                  </Button>
                </AccordionDetails>
              </Accordion>
            );
          })}
        </Box>
      ))}

      <ConfirmDialog
        open={confirmResetAll}
        title="Reset all component defaults"
        message="Every panel goes back to its built-in defaults. Settings made on individual panels are not affected."
        confirmLabel="Reset all"
        destructive
        onConfirm={resetAll}
        onCancel={() => setConfirmResetAll(false)}
      />
    </Box>
  );
}
