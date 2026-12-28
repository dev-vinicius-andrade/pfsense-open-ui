import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { FormValues } from '@/api/modules/openui';
import { formFields, groupsOf, type Spec } from '@/api/modules/vpnFields';
import { SpecForm, type Field } from '@/components/shared/SpecForm';

/** The appliance knows more choices than the lists here; the stored one stays selectable. */
const keepStored = (fields: Field[], values: FormValues): Field[] =>
  fields.map((f) => {
    const value = values[f.key];
    if (f.type !== 'select' || typeof value !== 'string' || f.options?.some(([v]) => v === value)) return f;
    return { ...f, options: [...(f.options ?? []), [value, value]] };
  });

/** The settings of a spec list, one collapsed section per group; `context` holds the main form's values. */
export function SettingsGroups({ specs, values, context = {}, onChange }: {
  specs: Spec[];
  values: FormValues;
  context?: FormValues;
  onChange: (values: FormValues) => void;
}) {
  const all = { ...context, ...values };
  return (
    <Box>
      {groupsOf(specs)
        .filter((group) => specs.some((s) => s.group === group && (!s.show || s.show(all))))
        .map((group) => (
          <Accordion key={group} variant="outlined" disableGutters slotProps={{ transition: { unmountOnExit: true } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle2">{group}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <SpecForm fields={keepStored(formFields(specs, group, context), values)} values={values} onChange={onChange} />
            </AccordionDetails>
          </Accordion>
        ))}
    </Box>
  );
}
