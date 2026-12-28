import { Box, Typography } from '@mui/material';
import { SpecForm } from '@/components/shared/SpecForm';
import type { FormValues } from '@/api/modules/openui';
import type { FieldGroup } from './fields';

/** `SpecForm` with headings. */
export function GroupedForm({ groups, values, onChange, existing }: {
  groups: FieldGroup[];
  values: FormValues;
  onChange: (values: FormValues) => void;
  /** The object is already stored, so its secrets may be left empty. */
  existing: boolean;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {groups.map((group, i) => {
        const fields = group.fields.map((f) =>
          f.secret && existing ? { ...f, required: false, help: 'Leave empty to keep the current one.' } : f);
        if (fields.every((f) => f.show && !f.show(values))) return null;
        return (
          <Box key={group.title ?? i}>
            {group.title && <Typography variant="subtitle1" sx={{ mt: 1 }}>{group.title}</Typography>}
            <SpecForm fields={fields} values={values} onChange={onChange} />
          </Box>
        );
      })}
    </Box>
  );
}
