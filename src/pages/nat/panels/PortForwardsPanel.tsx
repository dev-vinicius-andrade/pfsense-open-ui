import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { getErrorMessage } from '@/utils/errorMessage';
import { firewallQueryKeys } from '@/api/modules/firewall';
import {
  fetchPortForwards,
  deletePortForward,
  movePortForward,
  type PortForward,
} from '@/api/modules/nat';
import { PortForwardFormDialog } from '../PortForwardFormDialog';
import { useNatContext } from '../useNatContext';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { NAT_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

const QUERY_KEY = ['nat', 'port-forwards'];

interface PortForwardColumns {
  showStatus: boolean;
  showInterface: boolean;
  showProtocol: boolean;
  showSource: boolean;
  showDestination: boolean;
  showTarget: boolean;
  showDescription: boolean;
  enableReorder: boolean;
}

interface SortableRowProps {
  rule: PortForward;
  columns: PortForwardColumns;
  /** A move is being saved: ids are positions, so no other change may use them until the list is back. */
  isMoving: boolean;
  onEdit: (rule: PortForward) => void;
  onDelete: (rule: PortForward) => void;
}

function SortableRow({ rule, columns, isMoving, onEdit, onDelete }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: rule.id,
    disabled: !columns.enableReorder || isMoving,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <TableRow ref={setNodeRef} style={style}>
      {columns.enableReorder && (
      <TableCell sx={{ width: 48 }}>
        <IconButton size="small" {...listeners} {...attributes} aria-label="Drag to reorder">
          <DragIndicatorIcon fontSize="small" />
        </IconButton>
      </TableCell>
      )}
      {columns.showStatus && (
      <TableCell sx={{ width: 80 }}>
        <Chip
          label={rule.disabled ? 'Disabled' : 'Enabled'}
          color={rule.disabled ? 'default' : 'success'}
          size="small"
          variant="outlined"
        />
      </TableCell>
      )}
      {columns.showInterface && (
      <TableCell>{rule.interface.toUpperCase()}</TableCell>
      )}
      {columns.showProtocol && (
      <TableCell>{rule.protocol.toUpperCase()}</TableCell>
      )}
      {columns.showSource && (
      <TableCell>
        <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
          {rule.source || '*'}
          {rule.sourceport ? `:${rule.sourceport}` : ''}
        </Typography>
      </TableCell>
      )}
      {columns.showDestination && (
      <TableCell>
        <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
          {rule.destination}
          {rule.destport ? `:${rule.destport}` : ''}
        </Typography>
      </TableCell>
      )}
      {columns.showTarget && (
      <TableCell>
        <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
          {rule.target}:{rule.local_port}
        </Typography>
      </TableCell>
      )}
      {columns.showDescription && (
      <TableCell>
        <Typography variant="body2" noWrap sx={{ maxWidth: 200 }} title={rule.descr}>
          {rule.descr || '-'}
        </Typography>
      </TableCell>
      )}
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => onEdit(rule)} disabled={isMoving} aria-label="Edit rule">
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton size="small" color="error" onClick={() => onDelete(rule)} disabled={isMoving} aria-label="Delete rule">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}

interface PortForwardsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function PortForwardsPanel({ panelId, layout }: PortForwardsPanelProps) {
  const definition = NAT_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const config = {
    compactMode: (resolved.compactMode as boolean) ?? false,
    showStatus: (resolved.showStatus as boolean) ?? true,
    showInterface: (resolved.showInterface as boolean) ?? true,
    showProtocol: (resolved.showProtocol as boolean) ?? true,
    showSource: (resolved.showSource as boolean) ?? true,
    showDestination: (resolved.showDestination as boolean) ?? true,
    showTarget: (resolved.showTarget as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    enableReorder: (resolved.enableReorder as boolean) ?? true,
    showRefreshButton: (resolved.showRefreshButton as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const {
    hasPendingChanges,
    setHasPendingChanges,
    pfDialogOpen,
    setPfDialogOpen,
    pfEditingRule,
    pfDeleteTarget,
    setPfDeleteTarget,
    handlePfCreate,
    handlePfEdit,
  } = useNatContext();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { data: rules, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchPortForwards,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deletePortForward(id),
    onSuccess: async () => {
      setHasPendingChanges(true);
      void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      setPfDeleteTarget(null);
    },
    onError: (error: unknown) => {
      enqueueSnackbar(getErrorMessage(error, 'Failed to delete port forward rule'), { variant: 'error' });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: ({ from, to }: { from: number; to: number }) => movePortForward(from, to),
    onMutate: async ({ from, to }) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEY });
      const previous = queryClient.getQueryData<PortForward[]>(QUERY_KEY);
      if (previous) {
        queryClient.setQueryData(QUERY_KEY, arrayMove(previous, from, to).map((r, i) => ({ ...r, id: i })));
      }
      setHasPendingChanges(true);
      return { previous };
    },
    onError: (error: unknown, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(QUERY_KEY, context.previous);
      }
      enqueueSnackbar(getErrorMessage(error, 'Failed to reorder port forward rules'), { variant: 'error' });
    },
    // Returned so the rows stay locked until the real ids are loaded.
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  const applyChanges = useApplyChanges({
    endpoint: '/firewall/apply',
    invalidateKeys: [QUERY_KEY],
    onSuccess: () => setHasPendingChanges(false),
  });

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!config.enableReorder || !over || active.id === over.id || reorderMutation.isPending) return;
      reorderMutation.mutate({ from: Number(active.id), to: Number(over.id) });
    },
    [reorderMutation, config.enableReorder],
  );

  return (
    <Box data-panel-id={panelId} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <PendingChangesBanner
        hasChanges={hasPendingChanges}
        onApply={() => applyChanges.mutate()}
        isApplying={applyChanges.isPending}
      />

      {(config.showRefreshButton || config.showAddButton) && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mb: 2 }}>
          {config.showRefreshButton && (
            <Button startIcon={<RefreshIcon />} onClick={() => void refetch()} disabled={isLoading}>
              Refresh
            </Button>
          )}
          {config.showAddButton && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={handlePfCreate}>
              Add Rule
            </Button>
          )}
        </Box>
      )}

      {isLoading && (
        <Paper sx={{ p: 2 }}>
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} height={48} sx={{ mb: 1 }} />
          ))}
        </Paper>
      )}

      {isError && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="error" sx={{ mb: 2 }}>
            Failed to load port forward rules:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </Typography>
          <Button variant="outlined" onClick={() => void refetch()}>
            Retry
          </Button>
        </Paper>
      )}

      {!isLoading && !isError && (rules ?? []).length === 0 && (
        <Paper>
          <EmptyState message="No port forward rules configured. Add a rule to get started." />
        </Paper>
      )}

      {!isLoading && !isError && (rules ?? []).length > 0 && (
        <TableContainer component={Paper}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={(rules ?? []).map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <Table size="small" sx={config.compactMode ? { '& td, & th': { py: 0.25 } } : undefined}>
                <TableHead>
                  <TableRow>
                    {config.enableReorder && <TableCell sx={{ width: 48 }} />}
                    {config.showStatus && <TableCell sx={{ width: 80 }}>Status</TableCell>}
                    {config.showInterface && <TableCell>Interface</TableCell>}
                    {config.showProtocol && <TableCell>Protocol</TableCell>}
                    {config.showSource && <TableCell>Source</TableCell>}
                    {config.showDestination && <TableCell>Destination</TableCell>}
                    {config.showTarget && <TableCell>Redirect Target</TableCell>}
                    {config.showDescription && <TableCell>Description</TableCell>}
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(rules ?? []).map((rule) => (
                    <SortableRow
                      key={rule.id}
                      rule={rule}
                      columns={config}
                      isMoving={reorderMutation.isPending}
                      onEdit={handlePfEdit}
                      onDelete={(r) => setPfDeleteTarget(r)}
                    />
                  ))}
                </TableBody>
              </Table>
            </SortableContext>
          </DndContext>
        </TableContainer>
      )}

      <PortForwardFormDialog
        open={pfDialogOpen}
        onClose={() => setPfDialogOpen(false)}
        initialValues={pfEditingRule}
        queryKeyToInvalidate={QUERY_KEY}
        onSaved={() => setHasPendingChanges(true)}
      />

      <ConfirmDialog
        open={pfDeleteTarget !== null}
        title="Delete Port Forward Rule"
        message={`Are you sure you want to delete the port forward rule for ${pfDeleteTarget?.target}:${pfDeleteTarget?.local_port}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (pfDeleteTarget && !deleteMutation.isPending) deleteMutation.mutate(pfDeleteTarget.id);
        }}
        onCancel={() => setPfDeleteTarget(null)}
      />
    </Box>
  );
}