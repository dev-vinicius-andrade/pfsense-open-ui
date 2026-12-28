import { useState } from 'react';
import { TextField } from '@mui/material';
import {
  completeSigningRequest, replaceRevocationText, updateAuthority, updateRevocationList,
  type CertificateAuthority, type RevocationList,
} from '@/api/modules/certificates';
import type { Certificate } from '@/api/modules/system';
import { Check, FormDialog, PemField } from './certificateCommon';
import { PlainField } from './KeyFields';

/** Adds the certificate an outside authority made from this request. Mount per use. */
export function CompleteRequestDialog({ request, onClose }: { request: Certificate; onClose: () => void }) {
  const [crt, setCrt] = useState('');
  return (
    <FormDialog
      title={`Complete Request: ${request.descr}`}
      submitLabel="Save"
      disabled={!crt.trim()}
      onSubmit={() => completeSigningRequest(request.refid, crt)}
      onClose={onClose}
    >
      <PemField label="Signed Certificate (PEM)" value={crt} onChange={setCrt} required placeholder="-----BEGIN CERTIFICATE-----" />
    </FormDialog>
  );
}

export function EditAuthorityDialog({ authority, onClose }: { authority: CertificateAuthority; onClose: () => void }) {
  const [descr, setDescr] = useState(authority.descr);
  const [trust, setTrust] = useState(Boolean(authority.trust));
  const [randomserial, setRandomserial] = useState(Boolean(authority.randomserial));
  // An imported authority can have serial 0, which the API refuses.
  const [serial, setSerial] = useState(String(Math.max(1, Number(authority.serial) || 1)));
  const [crt, setCrt] = useState(authority.crt ?? '');
  const [prv, setPrv] = useState('');
  const next = Number(serial);
  const badSerial = !(Number.isSafeInteger(next) && next >= 1);
  return (
    <FormDialog
      title={`Edit Authority: ${authority.descr}`}
      submitLabel="Save"
      disabled={!descr.trim() || !crt.trim() || badSerial}
      onSubmit={() => updateAuthority(authority.id, {
        descr: descr.trim(), trust, randomserial, serial: next,
        crt: crt.trim() === (authority.crt ?? '').trim() ? undefined : crt,
        prv: prv.trim() ? prv : undefined,
      })}
      onClose={onClose}
    >
      <PlainField label="Name" value={descr} onChange={(e) => setDescr(e.target.value)} required />
      <Check label="Trust it on this firewall" checked={trust} onChange={setTrust} />
      <Check label="Use random serial numbers for what it signs" checked={randomserial} onChange={setRandomserial} />
      {!randomserial && (
        <TextField label="Next Serial Number" value={serial} onChange={(e) => setSerial(e.target.value)} error={badSerial} />
      )}
      <PemField label="Certificate (PEM)" value={crt} onChange={setCrt} required placeholder="-----BEGIN CERTIFICATE-----" />
      <PemField label="New Private Key (empty keeps the current one)" value={prv} onChange={setPrv} placeholder="-----BEGIN PRIVATE KEY-----" />
    </FormDialog>
  );
}

export function EditRevocationListDialog({ list, onClose }: { list: RevocationList; onClose: () => void }) {
  const internal = list.method === 'internal';
  const [descr, setDescr] = useState(list.descr);
  const [lifetime, setLifetime] = useState(String(list.lifetime ?? 730));
  const [text, setText] = useState(list.text ?? '');
  const days = Number(lifetime);
  const badLifetime = internal && !(Number.isInteger(days) && days >= 1 && days <= 8381);

  const save = async () => {
    // The data first: a missing endpoint then stops before anything changed.
    if (!internal && text.trim() !== (list.text ?? '').trim()) await replaceRevocationText(list.refid, text);
    if (internal) await updateRevocationList(list.id, { descr: descr.trim(), lifetime: days });
    else if (descr.trim() !== list.descr) await updateRevocationList(list.id, { descr: descr.trim() });
  };

  return (
    <FormDialog
      title={`Edit Revocation List: ${list.descr}`}
      submitLabel="Save"
      disabled={!descr.trim() || badLifetime || (!internal && !text.trim())}
      onSubmit={save}
      onClose={onClose}
    >
      <PlainField label="Name" value={descr} onChange={(e) => setDescr(e.target.value)} required />
      {internal ? (
        <TextField label="Lifetime (days)" value={lifetime} onChange={(e) => setLifetime(e.target.value)} error={badLifetime} helperText={badLifetime ? 'A number of days from 1 to 8381' : undefined} />
      ) : (
        <PemField label="Revocation List (PEM)" value={text} onChange={setText} required placeholder="-----BEGIN X509 CRL-----" />
      )}
    </FormDialog>
  );
}
