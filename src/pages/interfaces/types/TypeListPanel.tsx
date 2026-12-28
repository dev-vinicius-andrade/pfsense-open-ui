import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, IconButton, Paper, Skeleton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable } from '@/components/shared/DataTable';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { deleteInterfaceType, type TypeRow, type TypeState } from '@/api/modules/interfaceTypes';
import { isMissingEndpoint, readOpenUi } from '@/api/modules/openui';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelDefinition, PanelLayout } from '@/layout/types';
import { TypeFormDialog } from './TypeFormDialog';
import { refreshInterfaceType } from './refreshInterfaceType';
import type { TypeDef } from './typeDefs';

interface Props {
  def: TypeDef;
  definition?: PanelDefinition;
  panelId: string;
  layout?: PanelLayout;
}

export function TypeListPanel({ def, definition, panelId, layout }: Props) {
  const resolved: Record<string, unknown> =
    definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const shown = (key: string) => (resolved[key] as boolean | undefined) ?? true;
  const queryClient = useQueryClient();
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<TypeRow | null | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<TypeRow | null>(null);

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['openui', def.path],
    queryFn: () => readOpenUi<TypeState>(def.path),
    retry: false,
  });
  const remove = useMutation({
    mutationFn: (key: string) => deleteInterfaceType(def.path, key),
    onSuccess: (state) => refreshInterfaceType(queryClient, def.path, state),
    onSettled: () => setDeleteTarget(null),
  });

  if (isLoading) {
    return (
      <Paper sx={{ p: 2, height: '100%' }} data-panel-id={panelId}>
        <Skeleton variant="rounded" height={200} />
      </Paper>
    );
  }

  if (error || !data) {
    return (
      <Paper sx={{ p: 2, height: '100%' }} data-panel-id={panelId}>
        {isMissingEndpoint(error) ? (
          <Alert severity="info">
            The pfsense-open-ui endpoints this needs are not on the firewall. Run install.sh again: a pfSense upgrade
            that reinstalls the REST API package removes them.
          </Alert>
        ) : (
          <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
            Failed to load.
          </Alert>
        )}
      </Paper>
    );
  }

  const columns: { key: string; header: string; render: (row: TypeRow) => React.ReactNode }[] = def.columns
    .filter((c) => !c.setting || shown(c.setting))
    .map((c) => ({ key: c.key, header: c.header, render: (row) => c.text(row, data) }));
  const canDelete = !def.editOnly && shown('showDeleteAction');
  if (shown('showEditAction') || canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex' }}>
          {shown('showEditAction') && (
            <Tooltip title="Edit">
              <IconButton size="small" aria-label={`Edit ${row.key}`} onClick={() => setFormTarget(row)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Delete">
              <IconButton size="small" color="error" aria-label={`Delete ${String(row.iface ?? row.key)}`} onClick={() => setDeleteTarget(row)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      ),
    });
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Alert severity="warning" sx={{ mb: 2 }}>{def.warning}</Alert>
      <MutationErrorAlert error={remove.error} sx={{ mb: 2 }} />
      {!def.editOnly && shown('showAddButton') && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            {`Add ${def.noun}`}
          </Button>
        </Box>
      )}
      <DataTable columns={columns} rows={data.items} emptyMessage={def.empty} />

      {formTarget !== undefined && (
        <TypeFormDialog def={def} state={data} row={formTarget} onClose={() => setFormTarget(undefined)} />
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Delete ${def.noun}`}
        message={`Delete ${String(deleteTarget?.iface ?? deleteTarget?.key)}? ${def.warning}`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget && !remove.isPending) remove.mutate(deleteTarget.key);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
