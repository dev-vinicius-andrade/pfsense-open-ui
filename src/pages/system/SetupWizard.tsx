/** System > Setup Wizard: the stock wizard's steps, saved together at the end. */
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Step, StepLabel, Stepper, Typography } from '@mui/material';
import { readOpenUi, writeOpenUi, type FormValues } from '@/api/modules/openui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SpecForm } from '@/components/shared/SpecForm';
import { wizardInput, wizardSteps, type WizardState } from './setupWizardSteps';

function WizardForm({ state }: { state: WizardState }) {
  const [values, setValues] = useState<FormValues>(state as FormValues);
  const [step, setStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const save = useMutation({ mutationFn: () => writeOpenUi('system/wizard', wizardInput(values)) });
  const steps = wizardSteps(state);
  const current = steps[step];
  const mismatch = (values.admin_password ?? '') !== (values.confirm_password ?? '');
  const last = step === steps.length - 1;

  if (save.isSuccess) {
    return <Alert severity="success">Setup is saved. The firewall is reloading its configuration.</Alert>;
  }
  return (
    <Box sx={{ maxWidth: 640 }}>
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 2 }}>
        {steps.map((s) => <Step key={s.title}><StepLabel>{s.title}</StepLabel></Step>)}
      </Stepper>
      <Typography variant="h6">{current.title}</Typography>
      {current.intro && <Alert severity="info" sx={{ my: 1 }}>{current.intro}</Alert>}
      <SpecForm fields={current.fields} values={values} onChange={(next) => { save.reset(); setValues(next); }} />
      {last && mismatch && <Alert severity="error" sx={{ mt: 1 }}>The passwords do not match.</Alert>}
      <MutationErrorAlert error={save.error} sx={{ mt: 1 }} />
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button disabled={step === 0 || save.isPending} onClick={() => setStep(step - 1)}>Back</Button>
        {last ? (
          <Button variant="contained" disabled={mismatch || save.isPending} onClick={() => setConfirming(true)}>
            {save.isPending ? 'Saving...' : 'Save and reload'}
          </Button>
        ) : <Button variant="contained" onClick={() => setStep(step + 1)}>Next</Button>}
      </Box>
      <ConfirmDialog
        open={confirming}
        title="Reload the firewall"
        message="All services and interfaces are reloaded with these settings. A wrong network setting can cut your access to the firewall."
        confirmLabel="Save and reload"
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          save.mutate();
        }}
      />
    </Box>
  );
}

export function SetupWizard() {
  const query = useQuery({
    queryKey: ['system', 'wizard'],
    queryFn: () => readOpenUi<WizardState>('system/wizard'),
    refetchOnWindowFocus: false,
  });
  return (
    <QueryBoundary query={query} companion>
      {(state) => <WizardForm state={state} />}
    </QueryBoundary>
  );
}
