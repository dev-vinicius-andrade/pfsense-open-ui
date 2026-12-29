import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogContent, DialogTitle, IconButton, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { retryUnlessClientError } from '@/api/modules/services';

interface SectionProps<T extends { id: number }, Input extends object> {
  title: string;
  noun: string;
  queryKey: readonly string[];
  fetch: () => Promise<{ data: T[] }>;
  /** Only these rows of the list are shown. */
  where?: (item: T) => boolean;
  emptyMessage: string;
  save: (input: Input, current?: T) => Promise<unknown>;
  remove: (item: T) => Promise<unknown>;
  blank: Input;
  columns: [string, (item: T) => ReactNode][];
  form: (value: Input, onChange: (field: string, next: unknown) => void) => ReactNode;
  /** For objects whose deletion is not left pending. */
  deleteMessage?: string;
  /** The change is stored and waits to be applied. */
  onChanged: () => void;
}

/** A list with its add, edit and delete dialogs, for objects whose changes wait to be applied. */
export function ListSection<T extends { id: number }, Input extends object>(props: SectionProps<T, Input>) {
  const { title, noun, queryKey, columns, onChanged } = props;
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ current?: T; value: Input } | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const { data } = useQuery({ queryKey, queryFn: props.fetch, retry: retryUnlessClientError });
  const items = (data?.data ?? []).filter(props.where ?? (() => true));

  // Ids are positions: the dialog stays until the list is read again.
  const done = async () => {
    onChanged();
    await queryClient.invalidateQueries({ queryKey });
    setEditing(null);
    setDeleting(null);
  };
  const saving = useMutation({
    mutationFn: ({ current, value }: { current?: T; value: Input }) => props.save(value, current),
    onSuccess: done,
  });
  const removing = useMutation({ mutationFn: props.remove, onSuccess: done });

  return (
    <Paper sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">{title}</Typography>
        <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setEditing({ value: props.blank })}>
          Add {noun}
        </Button>
      </Box>

      {items.length === 0 ? (
        <EmptyState message={props.emptyMessage} />
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {columns.map(([name]) => (
                  <TableCell key={name}>{name}</TableCell>
                ))}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  {columns.map(([name, cell]) => (
                    <TableCell key={name}>{cell(item)}</TableCell>
                  ))}
                  <TableCell align="right">
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        aria-label={`Edit ${noun}`}
                        onClick={() => setEditing({ current: item, value: { ...(item as unknown as Input) } })}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete ${noun}`} onClick={() => setDeleting(item)}>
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

      <Dialog open={editing !== null} onClose={() => setEditing(null)} maxWidth="md" fullWidth>
        <DialogTitle>{editing?.current ? `Edit ${noun}` : `Add ${noun}`}</DialogTitle>
        <DialogContent>
          {editing && (
            <Box
              component="form"
              sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                saving.mutate(editing);
              }}
            >
              {props.form(editing.value, (field, next) =>
                setEditing((now) => now && { ...now, value: { ...now.value, [field]: next } }),
              )}
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" variant="contained" disabled={saving.isPending}>
                  {saving.isPending ? 'Saving...' : 'Save'}
                </Button>
              </Box>
            </Box>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${noun}`}
        message={props.deleteMessage ?? `Delete this ${noun.toLowerCase()}? This change will be pending until applied.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleting && !removing.isPending) removing.mutate(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
    </Paper>
  );
}
