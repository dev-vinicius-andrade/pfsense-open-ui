import { useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  ListSubheader,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import DeleteOutlineIcon from '@mui/icons-material/Delete';
import type { PanelDefinition, PanelLayout } from '../types';
import type { CatalogEntry } from '../contracts';
import { listPanelCatalog, resolvePanelRef } from './resolvePanelRef';
import {
  TAB_ORIENTATIONS,
  addTab,
  createTabId,
  describeTabRefProblem,
  moveTab,
  removeTab,
  renameTab,
  resolveTabContainerConfig,
  type ContainerTab,
  type TabOrientation,
} from './tabContainerConfig';

interface TabContainerEditorProps {
  panelId: string;
  layout: PanelLayout;
  definition?: PanelDefinition;
  /** Same signature as ComponentConfigEditor: updates merge into layout.componentConfig. */
  onConfigChange: (panelId: string, updates: Record<string, unknown>) => void;
}

const ORIENTATION_LABELS: Record<TabOrientation, string> = {
  top: 'Top',
  bottom: 'Bottom',
  left: 'Left (vertical)',
  right: 'Right (vertical)',
};

function groupByPage(entries: CatalogEntry[]): Array<[string, CatalogEntry[]]> {
  const groups = new Map<string, CatalogEntry[]>();
  for (const entry of entries) {
    groups.set(entry.sourcePageId, [...(groups.get(entry.sourcePageId) ?? []), entry]);
  }
  return Array.from(groups.entries());
}

function describeRef(panelRef: string): { text: string; isError: boolean } {
  const problem = describeTabRefProblem(panelRef);
  if (problem) return { text: problem, isError: true };
  const entry = resolvePanelRef(panelRef);
  if (!entry) return { text: `Panel not found: ${panelRef}`, isError: true };
  return { text: `${entry.sourcePageId} / ${entry.definition.title}`, isError: false };
}

export function TabContainerEditor({ panelId, layout, definition, onConfigChange }: TabContainerEditorProps) {
  const orientationLabelId = useId();
  const pickerLabelId = useId();
  const [pendingRef, setPendingRef] = useState('');
  const [addError, setAddError] = useState<string>();

  const config = resolveTabContainerConfig(panelId, layout, definition);
  const catalogGroups = groupByPage(listPanelCatalog());
  const commitTabs = (tabs: ContainerTab[]) => onConfigChange(panelId, { tabs });

  const handleAdd = () => {
    const problem = describeTabRefProblem(pendingRef);
    if (problem) {
      setAddError(problem);
      return;
    }
    const label = resolvePanelRef(pendingRef)?.definition.title ?? pendingRef;
    commitTabs(addTab(config.tabs, { id: createTabId(config.tabs), label, panelRef: pendingRef }));
    setPendingRef('');
    setAddError(undefined);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <FormControl size="small" fullWidth>
        <InputLabel id={orientationLabelId}>Orientation</InputLabel>
        <Select
          labelId={orientationLabelId}
          label="Orientation"
          value={config.orientation}
          onChange={(e) => onConfigChange(panelId, { orientation: e.target.value })}
        >
          {TAB_ORIENTATIONS.map((orientation) => (
            <MenuItem key={orientation} value={orientation}>
              {ORIENTATION_LABELS[orientation]}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        Tabs
      </Typography>
      {config.tabs.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No tabs yet. Pick a panel below and add it.
        </Typography>
      )}
      {config.tabs.map((tab, index) => {
        const name = tab.label.trim() || `tab ${index + 1}`;
        const refInfo = describeRef(tab.panelRef);
        return (
          <Stack key={tab.id} direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
            <TextField
              size="small"
              label={`Tab ${index + 1} label`}
              value={tab.label}
              onChange={(e) => commitTabs(renameTab(config.tabs, tab.id, e.target.value))}
              helperText={refInfo.text}
              error={refInfo.isError}
              fullWidth
            />
            <IconButton
              size="small"
              aria-label={`Move ${name} up`}
              disabled={index === 0}
              onClick={() => commitTabs(moveTab(config.tabs, tab.id, -1))}
            >
              <ArrowUpwardIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label={`Move ${name} down`}
              disabled={index === config.tabs.length - 1}
              onClick={() => commitTabs(moveTab(config.tabs, tab.id, 1))}
            >
              <ArrowDownwardIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label={`Remove ${name}`}
              onClick={() => commitTabs(removeTab(config.tabs, tab.id))}
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Stack>
        );
      })}

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <FormControl size="small" fullWidth>
          <InputLabel id={pickerLabelId}>Panel to add</InputLabel>
          <Select
            labelId={pickerLabelId}
            label="Panel to add"
            value={pendingRef}
            onChange={(e) => {
              setPendingRef(e.target.value);
              setAddError(undefined);
            }}
          >
            {catalogGroups.flatMap(([pageId, entries]) => [
              <ListSubheader key={`page-${pageId}`}>{pageId}</ListSubheader>,
              ...entries.map((entry) => (
                <MenuItem key={entry.ref} value={entry.ref}>
                  {entry.definition.title}
                </MenuItem>
              )),
            ])}
          </Select>
        </FormControl>
        <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={handleAdd} disabled={pendingRef === ''}>
          Add tab
        </Button>
      </Stack>
      {addError && <Alert severity="warning">{addError}</Alert>}
    </Box>
  );
}
