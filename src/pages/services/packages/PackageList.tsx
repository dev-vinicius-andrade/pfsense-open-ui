import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tooltip, Typography, Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { createObject, deleteObject, fetchRows, packageQueryKey, updateObject, type PackageRow } from '@/api/modules/bindRadius';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { FormValues } from '@/api/modules/openui';
import { incomplete, toBody, toFormValues, type FieldGroup } from './fields';
import { GroupedForm } from './GroupedForm';
import { PackageGate } from './PackageGate';

export type ListColumn = [header: string, cell: (row: PackageRow) => ReactNode];

interface Props {
  title: string;
  noun: string;
  /** Endpoint of the whole list, and of one object. */
  many: string;
  one: string;
  columns: ListColumn[];
  groups: FieldGroup[];
  /** The field that names a row in messages. */
  nameKey: string;
  compact?: boolean;
  /** Extra buttons on a row. */
  actions?: (row: PackageRow) => ReactNode;
}

interface TableViewProps extends Omit<Props, 'many'> {
  rows: PackageRow[];
  /** The parent object, for lists that live inside one. */
  parentId?: unknown;
}

/** A table with add, edit and delete. The firewall applies each change at once. */
export function ObjectTable({ title, noun, one, columns, groups, nameKey, compact, actions, rows, parentId }: TableViewProps) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ row?: PackageRow; values: FormValues } | null>(null);
  const [deleting, setDeleting] = useState<PackageRow | null>(null);
  const parent = parentId === undefined ? {} : { parent_id: parentId };

  // Ids are positions: the list is read again before the dialog closes.
  const reload = () => queryClient.invalidateQueries({ queryKey: packageQueryKey });
  const save = useMutation({
    mutationFn: ({ row, values }: { row?: PackageRow; values: FormValues }) => {
      const body = { ...toBody(groups, values), ...parent };
      return row ? updateObject(one, { ...body, id: row.id }) : createObject(one, body);
    },
    onSuccess: async () => { await reload(); setEditing(null); },
  });
  const remove = useMutation({
    mutationFn: (row: PackageRow) => deleteObject(one, { id: row.id, ...parent }),
    onSuccess: async () => { await reload(); setDeleting(null); },
    onError: () => setDeleting(null),
  });
  const open = (row?: PackageRow) => { save.reset(); setEditing({ row, values: toFormValues(groups, row) }); };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="h6">{title}</Typography>
        <Button variant="outlined" startIcon={<AddIcon />} onClick={() => open()}>Add {noun}</Button>
      </Box>
      <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
      {rows.length === 0 ? (
        <Paper><EmptyState message={`No ${title.toLowerCase()} yet.`} /></Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small" sx={compact ? { '& .MuiTableCell-root': { py: 0.25 } } : undefined}>
            <TableHead>
              <TableRow>
                {columns.map(([header]) => <TableCell key={header}>{header}</TableCell>)}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row, i) => (
                <TableRow key={i}>
                  {columns.map(([header, cell]) => <TableCell key={header}>{cell(row)}</TableCell>)}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {actions?.(row)}
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit ${String(row[nameKey])}`} onClick={() => open(row)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete ${String(row[nameKey])}`} onClick={() => setDeleting(row)}>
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

      {editing && (
        <Dialog open onClose={save.isPending ? undefined : () => setEditing(null)} maxWidth="sm" fullWidth>
          <DialogTitle>{editing.row ? `Edit ${noun}` : `Add ${noun}`}</DialogTitle>
          <DialogContent>
            <MutationErrorAlert error={save.error} />
            <GroupedForm
              groups={groups}
              values={editing.values}
              existing={Boolean(editing.row)}
              onChange={(values) => setEditing({ ...editing, values })}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditing(null)} disabled={save.isPending}>Cancel</Button>
            <Button
              variant="contained"
              disabled={save.isPending || incomplete(groups, editing.values, Boolean(editing.row))}
              onClick={() => save.mutate(editing)}
            >
              {save.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${noun}`}
        message={`Delete ${String(deleting?.[nameKey] ?? '')}? The firewall applies this at once.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleting && !remove.isPending) remove.mutate(deleting); }}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  );
}

export function PackageList({ many, ...props }: Props) {
  return (
    <PackageGate queryKey={[...packageQueryKey, many]} queryFn={() => fetchRows(many)}>
      {(rows) => <ObjectTable {...props} rows={rows} />}
    </PackageGate>
  );
}
