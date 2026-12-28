import { useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { exportPkcs12, generateCertificate, signRequest, type CertificateAuthority } from '@/api/modules/certificates';
import { EMPTY_KEY_FORM, checkKeyForm, checkLifetime, toKeyAndSubject, words, type KeyForm } from './certificateForm';
import { DIGESTS } from './csrForm';
import { KeyFields, PlainField, PlaceFields, SubjectField } from './KeyFields';
import { FormDialog, PemField } from './certificateCommon';
import { fileName, saveFile } from './certificateFiles';

function AuthorityField({ authorities, value, onChange }: {
  authorities: CertificateAuthority[]; value: string; onChange: (refid: string) => void;
}) {
  return (
    <TextField select label="Certificate Authority" value={value} onChange={(e) => onChange(e.target.value)} required helperText={authorities.length === 0 ? 'Create a certificate authority first.' : undefined}>
      {authorities.map((ca) => <MenuItem key={ca.refid} value={ca.refid}>{ca.descr}</MenuItem>)}
    </TextField>
  );
}

function TypeField({ value, onChange }: { value: 'server' | 'user'; onChange: (type: 'server' | 'user') => void }) {
  return (
    <TextField select label="Certificate Type" value={value} onChange={(e) => onChange(e.target.value as 'server' | 'user')}>
      <MenuItem value="server">Server</MenuItem>
      <MenuItem value="user">User</MenuItem>
    </TextField>
  );
}

/** A new key pair, signed by an authority of this firewall. */
export function NewCertificateDialog({ authorities, onClose }: { authorities: CertificateAuthority[]; onClose: () => void }) {
  const [form, setForm] = useState<KeyForm>({ ...EMPTY_KEY_FORM, lifetime: '398' });
  const [caref, setCaref] = useState(authorities[0]?.refid ?? '');
  const [submitted, setSubmitted] = useState(false);
  const change = (patch: Partial<KeyForm>) => setForm((f) => ({ ...f, ...patch }));
  const errors = submitted ? checkKeyForm(form) : {};
  const fields = { form, onChange: change, errors };
  const submit = () => {
    setSubmitted(true);
    if (Object.keys(checkKeyForm(form)).length > 0) return undefined;
    return generateCertificate({
      ...toKeyAndSubject(form), caref, type: form.type, dn_dns_sans: words(form.dns), dn_ip_sans: words(form.ips),
    });
  };
  return (
    <FormDialog title="New Certificate" submitLabel="Create" disabled={!caref} onSubmit={submit} onClose={onClose}>
      <AuthorityField authorities={authorities} value={caref} onChange={setCaref} />
      <SubjectField {...fields} name="descr" label="Name" help="How it is listed on this firewall" />
      <SubjectField {...fields} name="dn_commonname" label="Common Name" help="e.g. firewall.example.com" />
      <SubjectField {...fields} name="dns" label="DNS Names" help="Separate with commas. Repeat the common name here: most clients only check these names" />
      <SubjectField {...fields} name="ips" label="IP Addresses" help="Separate with commas" />
      <TypeField value={form.type} onChange={(type) => change({ type })} />
      <KeyFields form={form} onChange={change} />
      <TextField label="Lifetime (days)" value={form.lifetime} onChange={(e) => change({ lifetime: e.target.value })} error={!!errors.lifetime} helperText={errors.lifetime ?? 'Browsers refuse server certificates valid for more than 398 days'} />
      <PlaceFields {...fields} />
    </FormDialog>
  );
}

/** Signs a request made elsewhere; its private key stays where it was made. */
export function SignRequestDialog({ authorities, onClose }: { authorities: CertificateAuthority[]; onClose: () => void }) {
  const [caref, setCaref] = useState(authorities[0]?.refid ?? '');
  const [descr, setDescr] = useState('');
  const [csr, setCsr] = useState('');
  const [type, setType] = useState<'server' | 'user'>('server');
  const [dns, setDns] = useState('');
  const [ips, setIps] = useState('');
  const [digest, setDigest] = useState('sha256');
  const [lifetime, setLifetime] = useState('398');
  const badLifetime = checkLifetime(lifetime);
  return (
    <FormDialog
      title="Sign Request"
      submitLabel="Sign"
      disabled={!caref || !descr.trim() || !csr.trim() || !!badLifetime}
      onSubmit={() => signRequest({
        descr: descr.trim(), caref, csr, type, digest_alg: digest, lifetime: Number(lifetime), dn_dns_sans: words(dns), dn_ip_sans: words(ips),
      })}
      onClose={onClose}
    >
      <AuthorityField authorities={authorities} value={caref} onChange={setCaref} />
      <PlainField label="Name" value={descr} onChange={(e) => setDescr(e.target.value)} required />
      <PemField label="Signing Request (PEM)" value={csr} onChange={setCsr} required placeholder="-----BEGIN CERTIFICATE REQUEST-----" />
      <TypeField value={type} onChange={setType} />
      <PlainField label="DNS Names" value={dns} onChange={(e) => setDns(e.target.value)} helperText="Separate with commas" />
      <PlainField label="IP Addresses" value={ips} onChange={(e) => setIps(e.target.value)} helperText="Separate with commas" />
      <TextField select label="Digest" value={digest} onChange={(e) => setDigest(e.target.value)}>
        {DIGESTS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
      </TextField>
      <TextField label="Lifetime (days)" value={lifetime} onChange={(e) => setLifetime(e.target.value)} error={!!badLifetime} helperText={badLifetime} />
    </FormDialog>
  );
}

export function ExportPkcs12Dialog({ refid, name, onClose }: { refid: string; name: string; onClose: () => void }) {
  const [passphrase, setPassphrase] = useState('');
  return (
    <FormDialog
      title={`Export with Key: ${name}`}
      submitLabel="Download"
      onSubmit={() => exportPkcs12(refid, passphrase).then((file) => saveFile(file, fileName(name, 'p12')))}
      onClose={onClose}
    >
      <TextField
        type="password"
        label="Passphrase"
        value={passphrase}
        onChange={(e) => setPassphrase(e.target.value)}
        autoComplete="new-password"
        helperText="Protects the private key inside the file. Without one, anyone with the file has the key."
      />
    </FormDialog>
  );
}
