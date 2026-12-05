import React, { useCallback, useMemo } from 'react';
import {
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import type { TabContainerConfig } from '../contracts';
import { TAB_CONTAINER_REF } from '../contracts';
import { getPanelsForPage, getAllRegisteredPageIds } from '../panelRegistry';

interface TabContainerEditorProps {
  config: TabContainerConfig;
  onConfigChange: (updates: Partial<TabContainerConfig>) => void;
}

/** Build a flat list of all available panels across registered pages. */
function useAvailablePanels() {
  return useMemo(() => {
    const pageIds = getAllRegisteredPageIds();
    const entries: Array<{ ref: string; label: string }> = [];
    for (const pageId of pageIds) {
      // Skip core page to prevent self-nesting
      if (pageId === 'core') continue;
      const panels = getPanelsForPage(pageId);
      for (const panel of panels) {
        entries.push({
          ref: `${pageId}:${panel.id}`,
          label: `${panel.title} (${pageId})`,
        });
      }
    }
    return entries;
  }, []);
}

export const TabContainerEditor = React.memo(function TabContainerEditor({
  config,
  onConfigChange,
}: TabContainerEditorProps) {
  const availablePanels = useAvailablePanels();
  const [selectedPanelRef, setSelectedPanelRef] = React.useState('');

  const handleOrientationChange = useCallback(
    (value: TabContainerConfig['orientation']) => {
      onConfigChange({ orientation: value });
    },
    [onConfigChange],
  );

  const handleAddTab = useCallback(() => {
    if (!selectedPanelRef) return;
    if (selectedPanelRef === TAB_CONTAINER_REF) return;

    const existingRefs = new Set(config.tabs.map((t) => t.panelRef));
    if (existingRefs.has(selectedPanelRef)) return;

    const panelEntry = availablePanels.find((p) => p.ref === selectedPanelRef);
    const label = panelEntry ? panelEntry.label.split(' (')[0] : selectedPanelRef;

    const newTab = {
      id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      panelRef: selectedPanelRef,
    };

    onConfigChange({ tabs: [...config.tabs, newTab] });
    setSelectedPanelRef('');
  }, [selectedPanelRef, config.tabs, availablePanels, onConfigChange]);

  const handleRemoveTab = useCallback(
    (tabId: string) => {
      onConfigChange({ tabs: config.tabs.filter((t) => t.id !== tabId) });
    },
    [config.tabs, onConfigChange],
  );

  const handleRenameTab = useCallback(
    (tabId: string, newLabel: string) => {
      onConfigChange({
        tabs: config.tabs.map((t) => (t.id === tabId ? { ...t, label: newLabel } : t)),
      });
    },
    [config.tabs, onConfigChange],
  );

  const handleMoveTab = useCallback(
    (index: number, direction: -1 | 1) => {
      const newIndex = index + direction;
      if (newIndex < 0 || newIndex >= config.tabs.length) return;

      const newTabs = [...config.tabs];
      [newTabs[index], newTabs[newIndex]] = [newTabs[newIndex], newTabs[index]];
      onConfigChange({ tabs: newTabs });
    },
    [config.tabs, onConfigChange],
  );

  const isSelfNestingSelected = selectedPanelRef === TAB_CONTAINER_REF;
  const existingRefs = useMemo(() => new Set(config.tabs.map((t) => t.panelRef)), [config.tabs]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControl size="small" fullWidth>
        <InputLabel>Orientation</InputLabel>
        <Select
          value={config.orientation}
          label="Orientation"
          onChange={(e) => handleOrientationChange(e.target.value as TabContainerConfig['orientation'])}
        >
          <MenuItem value="top">Top</MenuItem>
          <MenuItem value="bottom">Bottom</MenuItem>
          <MenuItem value="left">Left</MenuItem>
          <MenuItem value="right">Right</MenuItem>
        </Select>
      </FormControl>

      <Divider />

      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        Tabs ({config.tabs.length})
      </Typography>

      <List dense disablePadding>
        {config.tabs.map((tab, index) => (
          <ListItem key={tab.id} sx={{ pl: 0, pr: 0 }}>
            <ListItemText
              primary={
                <TextField
                  size="small"
                  value={tab.label}
                  onChange={(e) => handleRenameTab(tab.id, e.target.value)}
                  fullWidth
                  slotProps={{ input: { sx: { fontSize: '0.85rem' } } }}
                />
              }
              secondary={
                <Typography variant="caption" color="text.secondary">
                  {tab.panelRef}
                </Typography>
              }
            />
            <ListItemSecondaryAction>
              <IconButton
                size="small"
                onClick={() => handleMoveTab(index, -1)}
                disabled={index === 0}
                aria-label="Move tab up"
              >
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                onClick={() => handleMoveTab(index, 1)}
                disabled={index === config.tabs.length - 1}
                aria-label="Move tab down"
              >
                <ArrowDownwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                onClick={() => handleRemoveTab(tab.id)}
                aria-label={`Remove tab ${tab.label}`}
                color="error"
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </ListItemSecondaryAction>
          </ListItem>
        ))}
      </List>

      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <FormControl size="small" fullWidth>
          <InputLabel>Add Panel</InputLabel>
          <Select
            value={selectedPanelRef}
            label="Add Panel"
            onChange={(e) => setSelectedPanelRef(e.target.value)}
            error={isSelfNestingSelected}
          >
            {availablePanels
              .filter((p) => !existingRefs.has(p.ref))
              .map((p) => (
                <MenuItem key={p.ref} value={p.ref}>
                  {p.label}
                </MenuItem>
              ))}
          </Select>
        </FormControl>
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          onClick={handleAddTab}
          disabled={!selectedPanelRef || isSelfNestingSelected}
          sx={{ minWidth: 'auto' }}
        >
          Add
        </Button>
      </Box>

      {isSelfNestingSelected && (
        <Typography variant="caption" color="error">
          A Tab Container cannot contain itself.
        </Typography>
      )}
    </Box>
  );
});