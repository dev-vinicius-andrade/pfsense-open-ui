import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  IconButton,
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
  Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { fetchPackages, systemQueryKeys } from '@/api/modules/system';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { useResetMutationsOnOpen } from '@/components/shared/mutationError';
import {
  fetchCronJobs,
  createCronJob,
  updateCronJob,
  deleteCronJob,
  servicesQueryKeys,
  type CronJob,
  type CronJobCreateInput,
} from '@/api/modules/services';

// --- Cron Job Form ---

interface CronJobFormProps {
  initialData?: CronJob | null;
  onSubmit: (data: CronJobCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

function CronJobForm({ initialData, onSubmit, onCancel, isSubmitting }: CronJobFormProps) {
  const [minute, setMinute] = useState(initialData?.minute ?? '*');
  const [hour, setHour] = useState(initialData?.hour ?? '*');
  const [dayOfMonth, setDayOfMonth] = useState(initialData?.mday ?? '*');
  const [month, setMonth] = useState(initialData?.month ?? '*');
  const [dayOfWeek, setDayOfWeek] = useState(initialData?.wday ?? '*');
  const [command, setCommand] = useState(initialData?.command ?? '');
  const [user, setUser] = useState(initialData?.who ?? 'root');
  const [description, setDescription] = useState(initialData?.description ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      minute,
      hour,
      mday: dayOfMonth,
      month,
      wday: dayOfWeek,
      command,
      who: user,
      description: description || undefined,
    });
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="subtitle2" color="text.secondary">
        Cron Expression
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <TextField
          label="Minute"
          value={minute}
          onChange={(e) => setMinute(e.target.value)}
          required
          sx={{ width: 80 }}
          placeholder="*"
        />
        <TextField
          label="Hour"
          value={hour}
          onChange={(e) => setHour(e.target.value)}
          required
          sx={{ width: 80 }}
          placeholder="*"
        />
        <TextField
          label="Day"
          value={dayOfMonth}
          onChange={(e) => setDayOfMonth(e.target.value)}
          required
          sx={{ width: 80 }}
          placeholder="*"
        />
        <TextField
          label="Month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          required
          sx={{ width: 80 }}
          placeholder="*"
        />
        <TextField
          label="Weekday"
          value={dayOfWeek}
          onChange={(e) => setDayOfWeek(e.target.value)}
          required
          sx={{ width: 80 }}
          placeholder="*"
        />
      </Box>
      <TextField
        label="Command"
        value={command}
        onChange={(e) => setCommand(e.target.value)}
        required
        fullWidth
        placeholder="/usr/local/bin/my-script.sh"
      />
      <TextField
        label="User"
        value={user}
        onChange={(e) => setUser(e.target.value)}
        required
        sx={{ maxWidth: 200 }}
      />
      <TextField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        fullWidth
      />
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save'}
        </Button>
      </Box>
    </Box>
  );
}

// --- Main Component ---

interface CronJobsTabProps {
  config?: Record<string, unknown>;
}

export function CronJobsTab({ config }: CronJobsTabProps = {}) {
  const showSchedule = (config?.showSchedule as boolean | undefined) ?? true;
  const showUser = (config?.showUser as boolean | undefined) ?? true;
  const showCommand = (config?.showCommand as boolean | undefined) ?? true;
  const compactMode = (config?.compactMode as boolean | undefined) ?? false;
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<CronJob | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CronJob | null>(null);

  // --- Query ---

  const {
    data: jobsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: servicesQueryKeys.cronJobs,
    queryFn: fetchCronJobs,
  });

  const cronJobs = jobsData?.data ?? [];

  // --- Mutations ---

  const createMutation = useMutation({
    mutationFn: createCronJob,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.cronJobs });
      setDialogOpen(false);
      setEditingJob(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<CronJobCreateInput> }) =>
      updateCronJob(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.cronJobs });
      setDialogOpen(false);
      setEditingJob(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCronJob,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.cronJobs });
      setDeleteTarget(null);
    },
  });

  // The REST API lists cron jobs without the Cron package but refuses every change. A real box always
  // lists at least the REST API package, so an empty list says nothing.
  const { data: packages } = useQuery({ queryKey: systemQueryKeys.packages, queryFn: fetchPackages });
  const cronMissing = !!packages?.data?.length && !packages.data.some((p) => /cron/i.test(p.name));

  // --- Handlers ---

  const handleFormSubmit = useCallback(
    (formData: CronJobCreateInput) => {
      if (editingJob) {
        updateMutation.mutate({ id: editingJob.id, input: formData });
      } else {
        createMutation.mutate(formData);
      }
    },
    [editingJob, createMutation, updateMutation],
  );

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  useResetMutationsOnOpen(dialogOpen, createMutation, updateMutation);

  // --- Render ---

  if (isLoading) {
    return (
      <Paper sx={{ p: 3 }}>
        <Skeleton height={48} sx={{ mb: 2 }} />
        <Skeleton height={200} />
      </Paper>
    );
  }

  if (isError) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>
          Failed to load cron jobs.
        </Typography>
        <Button variant="outlined" onClick={() => refetch()}>
          Retry
        </Button>
      </Paper>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Paper sx={{ p: compactMode ? 2 : 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Cron Jobs</Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            disabled={cronMissing}
            onClick={() => {
              setEditingJob(null);
              setDialogOpen(true);
            }}
          >
            Add Cron Job
          </Button>
        </Box>

        {cronMissing && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            The Cron package is not installed, so pfSense refuses changes to cron jobs. Install it under System,
            Package Manager in the pfSense web interface.
          </Alert>
        )}

        {cronJobs.length === 0 ? (
          <EmptyState message="No cron jobs configured." />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {showSchedule && (
                    <>
                      <TableCell>Minute</TableCell>
                      <TableCell>Hour</TableCell>
                      <TableCell>Day</TableCell>
                      <TableCell>Month</TableCell>
                      <TableCell>Weekday</TableCell>
                    </>
                  )}
                  {showCommand && <TableCell>Command</TableCell>}
                  {showUser && <TableCell>User</TableCell>}
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cronJobs.map((job) => (
                  <TableRow key={job.id}>
                    {showSchedule && (
                      <>
                        <TableCell>{job.minute}</TableCell>
                        <TableCell>{job.hour}</TableCell>
                        <TableCell>{job.mday}</TableCell>
                        <TableCell>{job.month}</TableCell>
                        <TableCell>{job.wday}</TableCell>
                      </>
                    )}
                    {showCommand && (
                      <TableCell>
                        <Typography variant="body2" noWrap sx={{ maxWidth: 200 }} title={job.command}>
                          {job.command}
                        </Typography>
                      </TableCell>
                    )}
                    {showUser && <TableCell>{job.who}</TableCell>}
                    <TableCell>{job.description || '-'}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setEditingJob(job);
                            setDialogOpen(true);
                          }}
                          aria-label="Edit cron job"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(job)}
                          aria-label="Delete cron job"
                        >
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

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingJob ? 'Edit Cron Job' : 'Add Cron Job'}</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={createMutation.error ?? updateMutation.error} sx={{ mb: 2 }} />
          <CronJobForm
            initialData={editingJob}
            onSubmit={handleFormSubmit}
            onCancel={() => setDialogOpen(false)}
            isSubmitting={isSubmitting}
          />
        </Box>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Cron Job"
        message={`Are you sure you want to delete the cron job "${deleteTarget?.description || deleteTarget?.command}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}