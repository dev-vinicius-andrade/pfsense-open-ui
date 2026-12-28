import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import { systemSettingsKeys, type Values } from '@/api/modules/systemSettings';
import { changesOf, risksOf, type Field } from './fields';
import { FieldGrid } from './FieldGrid';
import { Failure } from './Failure';
import { RiskDialog } from './RiskDialog';

export interface Saved {
  notice?: ReactNode;
  severity?: 'success' | 'warning' | 'error';
}

interface Props {
  /** Cache key of the settings. */
  id: string;
  title?: string;
  fields: Field[];
  load: () => Promise<Values>;
  save: (changes: Values, stored: Values) => Promise<Saved | void>;
  /** The settings come from an endpoint of `companion/`. */
  companion?: boolean;
  showHelp: boolean;
  /** Extra buttons; only usable while nothing is waiting to be saved. */
  actions?: (dirty: boolean, run: (work: () => Promise<Saved | void>) => void) => ReactNode;
}

export function SettingsForm({ id, title, fields, load, save, companion, showHelp, actions }: Props) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Values>({});
  const [risks, setRisks] = useState<string[]>([]);
  const query = useQuery({ queryKey: systemSettingsKeys.page(id), queryFn: load, retry: false });

  const mutation = useMutation({
    mutationFn: async (work: () => Promise<Saved | void>) => (await work()) ?? { notice: 'Saved.' },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: systemSettingsKeys.page(id) }),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={160} />;
  if (query.isError || !query.data) return <Failure error={query.error} companion={companion} />;

  const stored = query.data;
  const values = { ...stored, ...edits };
  const changes = changesOf(fields, stored, edits);
  const dirty = Object.keys(changes).length > 0;

  const submit = () => {
    setRisks([]);
    mutation.mutate(async () => {
      const saved = await save(changes, stored);
      setEdits({});
      return saved;
    });
  };

  return (
    <Stack
      spacing={2}
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        const found = risksOf(fields, stored, changes);
        if (found.length) setRisks(found);
        else submit();
      }}
    >
      {title && <Typography variant="subtitle1">{title}</Typography>}
      <FieldGrid
        fields={fields}
        values={values}
        showHelp={showHelp}
        onChange={(name, value) => {
          mutation.reset();
          setEdits((previous) => ({ ...previous, [name]: value }));
        }}
      />
      <Failure error={mutation.error} companion={companion} />
      {mutation.data?.notice && <Alert severity={mutation.data.severity ?? 'success'}>{mutation.data.notice}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" disabled={!dirty || mutation.isPending}>
          {mutation.isPending ? 'Working...' : 'Save'}
        </Button>
        <Button disabled={!Object.keys(edits).length || mutation.isPending} onClick={() => setEdits({})}>Discard</Button>
        {actions?.(dirty || mutation.isPending, (work) => mutation.mutate(work))}
      </Box>
      <RiskDialog risks={risks} onCancel={() => setRisks([])} onConfirm={submit} />
    </Stack>
  );
}
