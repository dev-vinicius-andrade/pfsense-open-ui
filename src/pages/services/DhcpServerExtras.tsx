import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogContent, DialogTitle, IconButton, MenuItem, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  DHCP_OPTION_TYPES,
  deleteDhcpAddressPool,
  deleteDhcpCustomOption,
  fetchDhcpAddressPools,
  fetchDhcpCustomOptions,
  retryUnlessClientError,
  saveDhcpAddressPool,
  saveDhcpCustomOption,
  servicesQueryKeys,
  type DhcpAddressPool,
  type DhcpAddressPoolInput,
  type DhcpCustomOption,
  type DhcpCustomOptionInput,
} from '@/api/modules/services';
import { AccessFields, ClientOptions, LeaseTimes, Row } from './dhcpFields';
import { dhcpFields } from './dhcpFieldSet';

interface Item {
  id: number;
  interface: string;
}

interface SectionProps<T extends Item, Input extends object> {
  title: string;
  noun: string;
  iface: string;
  queryKey: readonly string[];
  fetch: () => Promise<{ data: T[] }>;
  save: (iface: string, input: Input, current?: T) => Promise<unknown>;
  remove: (item: T) => Promise<unknown>;
  blank: Input;
  columns: [string, (item: T) => ReactNode][];
  form: (value: Input, onChange: (field: string, next: unknown) => void) => ReactNode;
  /** The change is stored and waits to be applied. */
  onChanged: () => void;
}

/** A list that belongs to one interface's DHCP server, with its add, edit and delete dialogs. */
function Section<T extends Item, Input extends object>(props: SectionProps<T, Input>) {
  const { title, noun, iface, queryKey, columns, onChanged } = props;
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ current?: T; value: Input } | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);
  const { data } = useQuery({ queryKey, queryFn: props.fetch, retry: retryUnlessClientError });
  const items = (data?.data ?? []).filter((item) => item.interface === iface);

  // Ids are positions: the dialog stays until the list is read again.
  const done = async () => {
    onChanged();
    await queryClient.invalidateQueries({ queryKey });
    setEditing(null);
    setDeleting(null);
  };
  const saving = useMutation({
    mutationFn: ({ current, value }: { current?: T; value: Input }) => props.save(iface, value, current),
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
        <EmptyState message={`No ${title.toLowerCase()} on this interface.`} />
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
        message={`Delete this ${noun.toLowerCase()}? This change will be pending until applied.`}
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

export function DhcpServerExtras({ iface, onChanged }: { iface: string; onChanged: () => void }) {
  return (
    <>
      <Section<DhcpAddressPool, DhcpAddressPoolInput>
        title="Additional Pools"
        noun="Pool"
        iface={iface}
        queryKey={servicesQueryKeys.dhcpAddressPools}
        fetch={fetchDhcpAddressPools}
        save={saveDhcpAddressPool}
        remove={deleteDhcpAddressPool}
        blank={{ range_from: '', range_to: '' }}
        columns={[
          ['Range', (p) => `${p.range_from} to ${p.range_to}`],
          ['Gateway', (p) => p.gateway || '-'],
          ['DNS Servers', (p) => p.dns_servers?.join(', ') || '-'],
        ]}
        form={(value, onChange) => (
          <>
            <Row>
              {dhcpFields(value, onChange).text('range_from', 'Pool Range From', { required: true })}
              {dhcpFields(value, onChange).text('range_to', 'Pool Range To', { required: true })}
            </Row>
            <ClientOptions value={value} onChange={onChange} />
            <LeaseTimes value={value} onChange={onChange} inherits />
            <AccessFields value={value} onChange={onChange} />
          </>
        )}
        onChanged={onChanged}
      />
      <Section<DhcpCustomOption, DhcpCustomOptionInput>
        title="Custom Options"
        noun="Option"
        iface={iface}
        queryKey={servicesQueryKeys.dhcpCustomOptions}
        fetch={fetchDhcpCustomOptions}
        save={(id, { number, type, value }, current) => saveDhcpCustomOption(id, { number, type, value }, current)}
        remove={deleteDhcpCustomOption}
        blank={{ number: 66, type: 'text', value: '' }}
        columns={[
          ['Number', (o) => o.number],
          ['Type', (o) => o.type],
          ['Value', (o) => o.value],
        ]}
        form={(value, onChange) => (
          <Row>
            <TextField
              label="Number"
              type="number"
              required
              value={value.number || ''}
              onChange={(e) => onChange('number', Number(e.target.value))}
              slotProps={{ htmlInput: { min: 1, max: 254 } }}
              sx={{ width: 120 }}
            />
            <TextField
              select
              label="Type"
              value={value.type}
              onChange={(e) => onChange('type', e.target.value)}
              sx={{ minWidth: 220 }}
            >
              {DHCP_OPTION_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </TextField>
            {dhcpFields(value, onChange).text('value', 'Value', { required: true })}
          </Row>
        )}
        onChanged={onChanged}
      />
    </>
  );
}
