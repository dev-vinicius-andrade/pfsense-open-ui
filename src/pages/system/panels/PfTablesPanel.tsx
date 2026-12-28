import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, IconButton, MenuItem, Paper, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import RefreshIcon from '@mui/icons-material/Refresh';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { isMissingEndpoint } from '@/api/modules/backup';
import { deletePfTableEntry, fetchPfTables, flushPfTable, gapQueryKeys } from '@/api/modules/gaps';
import type { PanelLayout } from '@/layout/types';

/** A table can hold hundreds of thousands of entries (bogons). */
const SHOWN = 500;

export function PfTablesPanel({ panelId }: { panelId: string; layout?: PanelLayout }) {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState('');
  const [search, setSearch] = useState('');
  // An entry, or `''` to empty the whole table.
  const [target, setTarget] = useState<string | null>(null);
  const { data: tables, isLoading, isError, refetch } = useQuery({ queryKey: gapQueryKeys.tables, queryFn: fetchPfTables });
  const table = tables?.find((t) => t.name === chosen) ?? tables?.[0];
  const removing = useMutation({
    mutationFn: ({ name, entry }: { name: string; entry: string }) =>
      entry ? deletePfTableEntry(name, entry) : flushPfTable(name),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: gapQueryKeys.tables });
      setTarget(null);
    },
  });

  if (isLoading) {
    return (
      <Paper sx={{ p: 3 }} data-panel-id={panelId}>
        <Skeleton height={240} />
      </Paper>
    );
  }
  if (isError) {
    return (
      <Paper sx={{ p: 3 }} data-panel-id={panelId}>
        <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
          Failed to load the tables.
        </Alert>
      </Paper>
    );
  }

  const found = (table?.entries ?? []).filter((e) => e.includes(search.trim()));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Paper sx={{ p: 3 }}>
        {isMissingEndpoint(removing.error) && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Removing one entry needs the endpoints of this UI: run install.sh on the firewall again. A pfSense upgrade
            removes them.
          </Alert>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
          <TextField
            select
            size="small"
            label="Table"
            value={table?.name ?? ''}
            onChange={(e) => setChosen(e.target.value)}
            sx={{ minWidth: 220 }}
          >
            {(tables ?? []).map((t) => <MenuItem key={t.name} value={t.name}>{t.name}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Search entries" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button startIcon={<RefreshIcon />} onClick={() => void refetch()}>Refresh</Button>
          <Button color="error" disabled={!table?.entries.length} onClick={() => setTarget('')}>Empty Table</Button>
          <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
            {found.length > SHOWN ? `${SHOWN} of ${found.length} shown` : `${found.length} entries`}
          </Typography>
        </Box>
        {found.length === 0 ? (
          <EmptyState message="No entries." />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>IP Address</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {found.slice(0, SHOWN).map((entry) => (
                  <TableRow key={entry}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{entry}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Remove">
                        <IconButton size="small" color="error" aria-label={`Remove ${entry}`} onClick={() => setTarget(entry)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
      <ConfirmDialog
        open={target !== null}
        title={target ? 'Remove Entry' : 'Empty Table'}
        message={target ? `Remove ${target} from ${table?.name}?` : `Remove every entry of ${table?.name}?`}
        confirmLabel={target ? 'Remove' : 'Empty'}
        destructive
        onConfirm={() => {
          if (table && target !== null && !removing.isPending) removing.mutate({ name: table.name, entry: target });
        }}
        onCancel={() => setTarget(null)}
      />
    </Box>
  );
}
