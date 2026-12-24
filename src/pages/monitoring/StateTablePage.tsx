import { useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  Box,
  Paper,
  TextField,
  IconButton,
  Typography,
  Alert,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteIcon from '@mui/icons-material/Delete';
import { canKillFirewallState, fetchFirewallStates, killFirewallState } from '@/api/modules/monitoring';
import type { FirewallState } from '@/api/modules/monitoring';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

const ROWS_PER_PAGE_OPTIONS = [25, 50, 100];

interface StateTablePageProps {
  config?: Record<string, unknown>;
}

export function StateTablePage({ config }: StateTablePageProps = {}) {
  const cfg = {
    showProtocol: (config?.showProtocol as boolean) ?? true,
    showSource: (config?.showSource as boolean) ?? true,
    showDestination: (config?.showDestination as boolean) ?? true,
    showAge: (config?.showAge as boolean) ?? true,
    showExpire: (config?.showExpire as boolean) ?? true,
  };
  const columnCount = 2 + (cfg.showProtocol ? 1 : 0) + (cfg.showSource ? 1 : 0) + (cfg.showDestination ? 1 : 0) + (cfg.showAge ? 1 : 0) + (cfg.showExpire ? 1 : 0);
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState('');
  const [killTarget, setKillTarget] = useState<FirewallState | null>(null);

  const {
    data,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ['monitoring', 'states', { page, perPage, search }],
    queryFn: () =>
      fetchFirewallStates({ page: page + 1, perPage, search: search || undefined }),
    placeholderData: keepPreviousData,
  });

  const states = data?.data ?? [];
  const total = data?.total ?? 0;
  const isLoading = isFetching;

  const killMutation = useMutation({
    mutationFn: killFirewallState,
    onSuccess: () => {
      setKillTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['monitoring', 'states'] });
    },
  });
  const isKilling = killMutation.isPending;

  const error = killMutation.error ?? queryError;
  const errorMessage = error
    ? error instanceof Error
      ? error.message
      : killMutation.error
        ? 'Failed to kill state'
        : 'Failed to fetch state table'
    : null;

  const loadStates = () => void refetch();

  const handleKillState = () => {
    if (!killTarget || isKilling) return;
    killMutation.mutate(killTarget);
  };

  const handlePageChange = (_: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handlePerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          placeholder="Search states (IP, port, protocol)..."
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          sx={{ minWidth: 300 }}
        />

        <Box sx={{ flex: 1 }} />

        <IconButton onClick={loadStates} aria-label="Refresh state table" disabled={isLoading}>
          <RefreshIcon />
        </IconButton>
      </Paper>

      {errorMessage && (
        <Alert severity="error" onClose={killMutation.error ? () => killMutation.reset() : undefined}>
          {errorMessage}
          <Button size="small" onClick={loadStates} sx={{ ml: 1 }}>
            Retry
          </Button>
        </Alert>
      )}

      <TableContainer component={Paper}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {cfg.showProtocol && <TableCell>Protocol</TableCell>}
              {cfg.showSource && <TableCell>Source</TableCell>}
              {cfg.showDestination && <TableCell>Destination</TableCell>}
              <TableCell>State</TableCell>
              {cfg.showAge && <TableCell align="right">Age (s)</TableCell>}
              {cfg.showExpire && <TableCell align="right">Expiry (s)</TableCell>}
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && states.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} align="center">
                  <Typography color="text.secondary" sx={{ py: 4 }}>
                    Loading state table...
                  </Typography>
                </TableCell>
              </TableRow>
            ) : states.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} align="center">
                  <Typography color="text.secondary" sx={{ py: 4 }}>
                    No active states found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              states.map((state) => (
                <TableRow key={state.id} hover>
                  {cfg.showProtocol && (
                    <TableCell>
                      <Chip label={state.protocol.toUpperCase()} size="small" variant="outlined" />
                    </TableCell>
                  )}
                  {cfg.showSource && (
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                      {state.source}:{state['source-port']}
                    </TableCell>
                  )}
                  {cfg.showDestination && (
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                      {state.destination}:{state['dest-port']}
                    </TableCell>
                  )}
                  <TableCell>{state.state}</TableCell>
                  {cfg.showAge && <TableCell align="right">{state.age}</TableCell>}
                  {cfg.showExpire && <TableCell align="right">{state.expiry}</TableCell>}
                  <TableCell align="center">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => setKillTarget(state)}
                      disabled={!canKillFirewallState(state)}
                      aria-label={`Kill state ${state.id}`}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={handlePageChange}
          rowsPerPage={perPage}
          onRowsPerPageChange={handlePerPageChange}
          rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
        />
      </TableContainer>

      <ConfirmDialog
        open={killTarget !== null}
        title="Kill Firewall State"
        message={
          killTarget
            ? `Are you sure you want to kill all states between ${killTarget.source} and ${killTarget.destination}? pfSense cannot kill a single one.`
            : ''
        }
        confirmLabel={isKilling ? 'Killing...' : 'Kill State'}
        cancelLabel="Cancel"
        onConfirm={handleKillState}
        onCancel={() => setKillTarget(null)}
        destructive
      />
    </Box>
  );
}