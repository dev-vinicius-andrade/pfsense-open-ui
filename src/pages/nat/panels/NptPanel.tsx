import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Chip, IconButton, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { isMissingEndpoint, MISSING_COMPANION } from '@/api/companion';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { deleteNptRule, fetchNptRules, nptQueryKey, saveNptRule, type NptRule } from '@/api/modules/npt';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { RecordDialog } from '@/components/shared/RecordDialog';
import type { RecordValues } from '@/components/shared/recordBody';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { errorMessage, useFirewallWrite } from '@/pages/firewall/useFirewallWrite';
import { nptFields } from '../nptFields';
import { NAT_PANELS } from '../panels';

const NEW_RULE = { interface: 'wan', disabled: false, dsttype: 'network', srcmask: 64, dstmask: 64 };

const prefix = (address: string, mask: number, not: boolean) => `${not ? '! ' : ''}${address}/${mask}`;

export function NptPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = NAT_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const showInterface = (resolved.showInterface as boolean) ?? true;
  const showDescription = (resolved.showDescription as boolean) ?? true;

  const rules = useQuery({ queryKey: nptQueryKey, queryFn: fetchNptRules, retry: (count, e) => !isMissingEndpoint(e) && count < 1 });
  const interfaces = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
  const [form, setForm] = useState<{ row?: NptRule } | null>(null);
  const [target, setTarget] = useState<NptRule | null>(null);
  const deletion = useFirewallWrite(nptQueryKey, (rule: NptRule) => deleteNptRule(rule.id), () => setTarget(null));

  if (rules.isError && isMissingEndpoint(rules.error)) return <Alert severity="info">{MISSING_COMPANION}</Alert>;

  const nameOf = (id: string) => interfaces.data?.find((i) => i.id === id)?.descr || id;
  const fields = nptFields(
    (interfaces.data ?? []).map((i) => [i.id, i.descr || i.id]),
    (interfaces.data ?? []).filter((i) => i.ipv6_type === 'track6').map((i) => [i.id, `${i.descr || i.id} delegated prefix`]),
  );

  return (
    <Box data-panel-id={panelId}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({})}>Add NPt rule</Button>
      </Box>
      {deletion.isError && <Alert severity="error" sx={{ mb: 1 }}>Delete failed: {errorMessage(deletion.error)}</Alert>}
      {rules.isLoading && <Skeleton height={96} />}
      {rules.isError && <Alert severity="error">Failed to load NPt rules.</Alert>}
      {rules.data?.length === 0 && <EmptyState message="No NPt rules." />}
      {!!rules.data?.length && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>State</TableCell>
                {showInterface && <TableCell>Interface</TableCell>}
                <TableCell>External Prefix</TableCell>
                <TableCell>Internal Prefix</TableCell>
                {showDescription && <TableCell>Description</TableCell>}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rules.data.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell><Chip size="small" variant="outlined" color={rule.disabled ? 'default' : 'success'} label={rule.disabled ? 'Disabled' : 'Enabled'} /></TableCell>
                  {showInterface && <TableCell>{nameOf(rule.interface)}</TableCell>}
                  <TableCell>
                    {rule.dsttype === 'network' ? prefix(rule.dst, rule.dstmask, rule.dstnot) : `${rule.dstnot ? '! ' : ''}${nameOf(rule.dsttype)} delegated prefix`}
                  </TableCell>
                  <TableCell>{prefix(rule.src, rule.srcmask, rule.srcnot)}</TableCell>
                  {showDescription && <TableCell>{rule.descr || '-'}</TableCell>}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit NPt rule ${rule.id + 1}`} onClick={() => setForm({ row: rule })}><EditIcon fontSize="small" /></IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" aria-label={`Delete NPt rule ${rule.id + 1}`} onClick={() => { deletion.reset(); setTarget(rule); }}><DeleteIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {form && (
        <RecordDialog
          title={form.row ? 'Edit NPt rule' : 'Add NPt rule'}
          fields={fields}
          initial={(form.row ?? NEW_RULE) as unknown as RecordValues}
          queryKey={nptQueryKey}
          submit={(body) => saveNptRule(body, form.row?.id)}
          onClose={() => setForm(null)}
        />
      )}
      <ConfirmDialog
        open={target !== null}
        title="Delete NPt rule"
        message={`Delete the rule for ${target?.src}/${target?.srcmask}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (target && !deletion.isPending) deletion.mutate(target); }}
        onCancel={() => setTarget(null)}
      />
    </Box>
  );
}
