import { useState, type ReactNode } from 'react';
import { Box, Button, IconButton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import type { FormValues } from '@/api/modules/openui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { SimpleTable, type Column } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';
import type { PortalChange } from './usePortalChange';

interface Props<T> {
  noun: string;
  rows: T[];
  columns: Column<T>[];
  fields: Field[];
  blank: FormValues;
  values: (row: T) => FormValues;
  /** What identifies a row for the firewall. */
  keyOf: (row: T) => string;
  change: PortalChange;
  save: (values: FormValues, previous: string) => Record<string, unknown>;
  remove: (previous: string) => Record<string, unknown>;
  dense: boolean;
  disabled?: boolean;
  actions?: (row: T) => ReactNode;
}

/** A list of one zone with its add, edit and delete dialogs. */
export function ZoneList<T>(props: Props<T>) {
  const { noun, change } = props;
  const [editing, setEditing] = useState<{ values: FormValues; previous: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const open = (next: { values: FormValues; previous: string }) => {
    change.reset();
    setEditing(next);
  };

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <Button size="small" variant="outlined" startIcon={<AddIcon />} disabled={props.disabled} onClick={() => open({ values: props.blank, previous: '' })}>
          Add {noun}
        </Button>
      </Box>
      <SimpleTable
        dense={props.dense}
        empty={`No ${noun} entries.`}
        rows={props.rows}
        columns={[
          ...props.columns,
          ['Actions', (row) => (
            <Box sx={{ whiteSpace: 'nowrap' }}>
              <Tooltip title="Edit">
                <IconButton size="small" aria-label={`Edit ${noun} ${props.keyOf(row)}`} onClick={() => open({ values: props.values(row), previous: props.keyOf(row) })}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete">
                <IconButton size="small" color="error" aria-label={`Delete ${noun} ${props.keyOf(row)}`} onClick={() => setDeleting(props.keyOf(row))}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {props.actions?.(row)}
            </Box>
          )],
        ]}
      />
      {editing && (
        <FormDialog
          title={editing.previous ? `Edit ${noun}` : `Add ${noun}`}
          fields={props.fields}
          initial={editing.values}
          error={change.error}
          saving={change.isPending}
          onClose={() => setEditing(null)}
          onSave={(values) => change.mutate(props.save(values, editing.previous), { onSuccess: () => setEditing(null) })}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${noun}`}
        message={`Delete ${noun} ${deleting}?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting !== null) change.mutate(props.remove(deleting));
          setDeleting(null);
        }}
      />
    </>
  );
}
