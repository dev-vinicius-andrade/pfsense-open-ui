import { Fragment } from 'react';
import { Box, Typography } from '@mui/material';
import { bindingLabels, isMacPlatform } from './bindings';

const MAC = isMacPlatform();

/** One key cap. */
export function Key({ children }: { children: string }) {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-block',
        minWidth: 22,
        px: 0.75,
        py: 0.125,
        borderRadius: 0.75,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'action.hover',
        fontFamily: 'monospace',
        fontSize: '0.75rem',
        lineHeight: 1.6,
        textAlign: 'center',
      }}
    >
      {children}
    </Box>
  );
}

function Joiner({ children }: { children: string }) {
  return (
    <Typography component="span" variant="caption" color="text.secondary">
      {children}
    </Typography>
  );
}

/**
 * A binding as key caps: `+` between keys pressed together, "then" between steps
 * (`Ctrl` + `K`, `G` then `D`). Shows `emptyLabel` when there is no binding.
 */
export function BindingChips({
  binding,
  emptyLabel = 'Not set',
  mac = MAC,
}: {
  binding: string | null | undefined;
  emptyLabel?: string;
  mac?: boolean;
}) {
  const steps = binding ? bindingLabels(binding, mac) : [];
  if (steps.length === 0) {
    return (
      <Typography component="span" variant="body2" color="text.secondary">
        {emptyLabel}
      </Typography>
    );
  }
  return (
    <Box component="span" sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'center', whiteSpace: 'nowrap' }}>
      {steps.map((step, stepIndex) => (
        <Fragment key={stepIndex}>
          {stepIndex > 0 && <Joiner>then</Joiner>}
          {step.map((label, keyIndex) => (
            <Fragment key={label + keyIndex}>
              {keyIndex > 0 && <Joiner>+</Joiner>}
              <Key>{label}</Key>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </Box>
  );
}
