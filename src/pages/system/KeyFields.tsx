import { Box, MenuItem, TextField, type TextFieldProps } from '@mui/material';
import { CURVES, DIGESTS, KEY_LENGTHS, type CsrForm } from './csrForm';

export type TextKey =
  | 'descr' | 'dn_commonname' | 'dns' | 'ips' | 'dn_country' | 'dn_state' | 'dn_city' | 'dn_organization' | 'dn_organizationalunit';

/**
 * Names on a certificate are about a server, not the person typing: ask the browser and password managers
 * not to offer contact details over them.
 */
export function PlainField({ slotProps, ...props }: TextFieldProps) {
  return (
    <TextField
      {...props}
      autoComplete="off"
      slotProps={{
        ...slotProps,
        htmlInput: { 'data-1p-ignore': true, 'data-bwignore': true, 'data-lpignore': 'true', 'data-protonpass-ignore': 'true' },
      }}
    />
  );
}

interface FieldsProps {
  form: CsrForm;
  onChange: (patch: Partial<CsrForm>) => void;
  errors: Partial<Record<keyof CsrForm, string>>;
}

export function SubjectField({ form, onChange, errors, name, label, help }: FieldsProps & { name: TextKey; label: string; help?: string }) {
  return (
    <PlainField
      label={label}
      value={form[name]}
      onChange={(e) => onChange({ [name]: e.target.value })}
      error={!!errors[name]}
      helperText={errors[name] ?? help}
      fullWidth
    />
  );
}

export function KeyFields({ form, onChange }: Omit<FieldsProps, 'errors'>) {
  return (
    <Box sx={{ display: 'flex', gap: 2, '& > *': { flex: 1 } }}>
      <TextField select label="Key Type" value={form.keytype} onChange={(e) => onChange({ keytype: e.target.value as CsrForm['keytype'] })}>
        <MenuItem value="RSA">RSA</MenuItem>
        <MenuItem value="ECDSA">ECDSA</MenuItem>
      </TextField>
      {form.keytype === 'RSA' ? (
        <TextField select label="Key Length" value={form.keylen} onChange={(e) => onChange({ keylen: Number(e.target.value) })}>
          {KEY_LENGTHS.map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
        </TextField>
      ) : (
        <TextField select label="Curve" value={form.ecname} onChange={(e) => onChange({ ecname: e.target.value })}>
          {CURVES.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
        </TextField>
      )}
      <TextField select label="Digest" value={form.digest_alg} onChange={(e) => onChange({ digest_alg: e.target.value })}>
        {DIGESTS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
      </TextField>
    </Box>
  );
}

export function PlaceFields(props: FieldsProps) {
  return (
    <>
      <SubjectField {...props} name="dn_organization" label="Organization" />
      <SubjectField {...props} name="dn_organizationalunit" label="Organizational Unit" />
      <SubjectField {...props} name="dn_city" label="City" />
      <SubjectField {...props} name="dn_state" label="State or Province" />
      <SubjectField {...props} name="dn_country" label="Country Code" help="Two letters, such as US" />
    </>
  );
}
