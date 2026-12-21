import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  createSchedule,
  deleteSchedule,
  fetchSchedules,
  firewallQueryKeys,
  updateSchedule,
  type Schedule,
  type ScheduleInput,
} from '@/api/modules/firewall';
import { ScheduleFormDialog } from './ScheduleFormDialog';
import { describeTimeRange } from './scheduleFormat';
import { errorMessage, useFirewallWrite } from './useFirewallWrite';

export function SchedulesPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Schedule | null>(null);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: firewallQueryKeys.schedules,
    queryFn: fetchSchedules,
  });

  const schedules = data?.data ?? [];

  const saveMutation = useFirewallWrite(
    firewallQueryKeys.schedules,
    (input: ScheduleInput) => (editing ? updateSchedule(editing.id, input) : createSchedule(input)),
    () => setFormOpen(false),
  );
  const deleteMutation = useFirewallWrite(
    firewallQueryKeys.schedules,
    (schedule: Schedule) => deleteSchedule(schedule.id),
    () => setDeleteTarget(null),
  );

  return (
    <Box>
      <PageHeader
        title="Firewall Schedules"
        actions={
          <>
            <Button startIcon={<RefreshIcon />} onClick={() => refetch()} disabled={isLoading}>
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditing(null);
                saveMutation.reset();
                setFormOpen(true);
              }}
            >
              Add schedule
            </Button>
          </>
        }
      />

      {deleteMutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to delete schedule: {errorMessage(deleteMutation.error)}
        </Alert>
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
            Failed to load schedules:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </Typography>
          <Button variant="outlined" onClick={() => refetch()}>
            Retry
          </Button>
        </Paper>
      )}

      {!isLoading && !isError && schedules.length === 0 && (
        <Paper>
          <EmptyState message="No firewall schedules configured." />
        </Paper>
      )}

      {!isLoading && !isError && schedules.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Time Ranges</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {schedules.map((schedule) => (
                <ScheduleRow
                  key={schedule.name}
                  schedule={schedule}
                  onEdit={() => {
                    setEditing(schedule);
                    saveMutation.reset();
                    setFormOpen(true);
                  }}
                  onDelete={() => {
                    deleteMutation.reset();
                    setDeleteTarget(schedule);
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <ScheduleFormDialog
        open={formOpen}
        schedule={editing}
        saving={saveMutation.isPending}
        error={errorMessage(saveMutation.error)}
        onClose={() => setFormOpen(false)}
        onSubmit={(input) => saveMutation.mutate(input)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete schedule"
        message={`Delete schedule "${deleteTarget?.name}"? Rules that use it will no longer be time-limited.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}

function ScheduleRow({ schedule, onEdit, onDelete }: { schedule: Schedule; onEdit: () => void; onDelete: () => void }) {
  return (
    <TableRow>
      <TableCell>
        <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
          {schedule.name}
        </Typography>
      </TableCell>
      <TableCell>
        {schedule.timerange.length === 0 ? (
          '-'
        ) : (
          schedule.timerange.map((r) => (
            <Typography key={r.id} variant="body2" title={r.description || undefined}>
              {describeTimeRange(r)}
            </Typography>
          ))
        )}
      </TableCell>
      <TableCell>
        {schedule.active === undefined ? '-' : <Chip size="small" variant="outlined" color={schedule.active ? 'success' : 'default'} label={schedule.active ? 'Active now' : 'Inactive'} />}
      </TableCell>
      <TableCell>
        <Typography
          variant="body2"
          noWrap
          sx={{ maxWidth: 200 }}
          title={schedule.description}
        >
          {schedule.description || '-'}
        </Typography>
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <Tooltip title="Edit">
          <IconButton size="small" aria-label={`Edit schedule ${schedule.name}`} onClick={onEdit}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton size="small" aria-label={`Delete schedule ${schedule.name}`} onClick={onDelete}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}