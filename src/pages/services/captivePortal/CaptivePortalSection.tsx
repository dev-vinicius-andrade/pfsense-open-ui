import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { fetchPortal, type PortalState } from '@/api/modules/captivePortal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';
import { PORTAL_QUERY, usePortalChange } from './usePortalChange';
import { ZoneDetails } from './ZoneDetails';

const ZONE_FIELDS: Field[] = [
  { key: 'zone', label: 'Zone name', required: true, help: 'Letters, digits and underscores; not starting with a digit.' },
  { key: 'descr', label: 'Zone description' },
];

function Zones({ state, dense }: { state: PortalState; dense: boolean }) {
  const change = usePortalChange();
  const [selected, setSelected] = useState('');
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const zone = state.zones.find((z) => z.name === selected) ?? state.zones[0];
  const interfaces = (names: unknown) =>
    (Array.isArray(names) ? names : []).map((n) => state.interfaces.find((i) => i.value === n)?.label ?? n).join(', ');

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="h6">Captive Portal zones</Typography>
        <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => { change.reset(); setAdding(true); }}>
          Add zone
        </Button>
      </Box>
      <MutationErrorAlert error={adding ? null : change.error} sx={{ mb: 1 }} />
      <SimpleTable
        dense={dense}
        empty="No captive portal zones."
        rows={state.zones}
        columns={[
          ['Zone', (z) => (
            <Button size="small" variant={z.name === zone?.name ? 'contained' : 'text'} onClick={() => setSelected(z.name)}>{z.name}</Button>
          )],
          ['Status', (z) => (z.settings.enable ? 'Enabled' : 'Disabled')],
          ['Interfaces', (z) => interfaces(z.settings.cinterface) || '-'],
          ['Description', (z) => String(z.settings.descr || '-')],
          ['Actions', (z) => <Button size="small" color="error" aria-label={`Delete zone ${z.name}`} onClick={() => setDeleting(z.name)}>Delete</Button>],
        ]}
      />
      {zone && <ZoneDetails key={zone.name} state={state} zone={zone} dense={dense} />}
      {adding && (
        <FormDialog
          title="Add zone"
          fields={ZONE_FIELDS}
          initial={{ zone: '', descr: '' }}
          error={change.error}
          saving={change.isPending}
          onClose={() => setAdding(false)}
          onSave={(values) => change.mutate({ ...values, action: 'zone_add' }, {
            onSuccess: () => {
              setSelected(String(values.zone).toLowerCase());
              setAdding(false);
            },
          })}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete zone"
        message={`Delete zone ${deleting}? Its users are disconnected and its vouchers, lists and files are removed.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          change.mutate({ action: 'zone_delete', zone: deleting });
          setDeleting(null);
        }}
      />
    </>
  );
}

export function CaptivePortalSection({ dense }: { dense: boolean }) {
  const query = useQuery({ queryKey: PORTAL_QUERY, queryFn: fetchPortal });
  return (
    <QueryBoundary query={query} companion>
      {(state) => <Zones state={state} dense={dense} />}
    </QueryBoundary>
  );
}
