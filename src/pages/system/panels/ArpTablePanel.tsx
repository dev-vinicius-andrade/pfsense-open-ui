import { useState, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  IconButton,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { deleteArpEntry } from '@/api/modules/gaps';
import RefreshIcon from '@mui/icons-material/Refresh';
import { EmptyState } from '@/components/shared/EmptyState';
import { fetchArpTable, systemQueryKeys, type ArpEntry } from '@/api/modules/system';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { ARP_TABLE_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface ArpTablePanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function ArpTablePanel({ panelId, layout }: ArpTablePanelProps) {
  const definition = ARP_TABLE_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showMacAddress: (resolved.showMacAddress as boolean) ?? true,
    showInterface: (resolved.showInterface as boolean) ?? true,
    showType: (resolved.showType as boolean) ?? true,
    showExpires: (resolved.showExpires as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showSearch: (resolved.showSearch as boolean) ?? true,
    showRefreshButton: (resolved.showRefreshButton as boolean) ?? true,
    showEntryCount: (resolved.showEntryCount as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
    monospaceMac: (resolved.monospaceMac as boolean) ?? true,
  };
  const showToolbar = config.showSearch || config.showRefreshButton || config.showEntryCount;

  const [searchText, setSearchText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ArpEntry | null>(null);
  const queryClient = useQueryClient();
  const deleteMutation = useMutation({
    mutationFn: deleteArpEntry,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: systemQueryKeys.arpTable });
      setDeleteTarget(null);
    },
  });

  const {
    data: arpData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: systemQueryKeys.arpTable,
    queryFn: fetchArpTable,
  });

  const entries = useMemo(() => arpData?.data ?? [], [arpData]);

  const filteredEntries = useMemo(() => {
    if (!searchText.trim()) return entries;
    const lowerSearch = searchText.toLowerCase().trim();
    return entries.filter(
      (e) =>
        e.ip_address.toLowerCase().includes(lowerSearch) ||
        e.mac_address.toLowerCase().includes(lowerSearch) ||
        e.interface.toLowerCase().includes(lowerSearch),
    );
  }, [entries, searchText]);

  if (isLoading) {
    return (
      <Paper sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
          <Skeleton height={48} sx={{ mb: 2, width: '100%' }} />
          <Skeleton height={300} sx={{ width: '100%' }} />
        </Box>
      </Paper>
    );
  }

  if (isError) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
          <Typography color="error" sx={{ mb: 2 }}>
            Failed to load ARP table.
          </Typography>
          <Button variant="outlined" onClick={() => refetch()}>
            Retry
          </Button>
        </Box>
      </Paper>
    );
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Search */}
      {showToolbar && (
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          {config.showSearch && (
            <TextField
              size="small"
              placeholder="Search by IP, MAC, or interface..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              sx={{ minWidth: 300 }}
              aria-label="Search ARP table"
            />
          )}
          {config.showRefreshButton && (
            <Button
              startIcon={<RefreshIcon />}
              onClick={() => refetch()}
              aria-label="Refresh ARP table"
            >
              Refresh
            </Button>
          )}
          {config.showEntryCount && (
            <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
              {filteredEntries.length} of {entries.length} entries
            </Typography>
          )}
        </Box>
      </Paper>
      )}

      {/* Table */}
      <Paper>
        {filteredEntries.length === 0 ? (
          <EmptyState message="No ARP entries match your search." />
        ) : (
          <TableContainer>
            <Table size="small" sx={config.compactMode ? { '& .MuiTableCell-root': { py: 0.25 } } : undefined}>
              <TableHead>
                <TableRow>
                  <TableCell>IP Address</TableCell>
                  {config.showMacAddress && <TableCell>MAC Address</TableCell>}
                  {config.showInterface && <TableCell>Interface</TableCell>}
                  {config.showType && <TableCell>Type</TableCell>}
                  {config.showExpires && <TableCell>Expires</TableCell>}
                  {config.showDeleteAction && <TableCell align="right">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={`${entry.ip_address}-${entry.mac_address}`}>
                    <TableCell>{entry.ip_address}</TableCell>
                    {config.showMacAddress && (
                      <TableCell sx={config.monospaceMac ? { fontFamily: 'monospace' } : undefined}>
                        {entry.mac_address}
                      </TableCell>
                    )}
                    {config.showInterface && <TableCell>{entry.interface.toUpperCase()}</TableCell>}
                    {config.showType && (
                      <TableCell>
                        {entry.type.charAt(0).toUpperCase() + entry.type.slice(1)}
                      </TableCell>
                    )}
                    {config.showExpires && <TableCell>{entry.expires ?? '-'}</TableCell>}
                    {config.showDeleteAction && (
                      <TableCell align="right">
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            aria-label={`Delete ARP entry ${entry.ip_address}`}
                            onClick={() => setDeleteTarget(entry)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete ARP Entry"
        message={`Delete the ARP entry of ${deleteTarget?.ip_address}? The device is asked for its address again when needed.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget && !deleteMutation.isPending) deleteMutation.mutate(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}