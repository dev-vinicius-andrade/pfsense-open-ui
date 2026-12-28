import { Box, Button, IconButton, MenuItem, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { IpsecEncryption, IpsecProposal } from '@/api/modules/vpn';
import { DH_GROUP_OPTIONS, ENCRYPTION_OPTIONS, HASH_OPTIONS } from '../ipsecOptions';
import { DEFAULT_KEYLEN, keylensOf } from './proposals';

type Option = { value: string | number; label: string };

function Choice({ label, value, options, onChange }: { label: string; value: string | number; options: Option[]; onChange: (value: string) => void }) {
  return (
    <TextField select size="small" label={label} value={value} onChange={(e) => onChange(String(e.target.value))} sx={{ flex: '1 1 130px' }}>
      {options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
    </TextField>
  );
}

/** Algorithm and, where there is one, its key length. */
export function CipherChoice({ suffix, name, keylen, onChange }: {
  suffix: string;
  name: IpsecEncryption;
  keylen?: number;
  onChange: (name: IpsecEncryption, keylen?: number) => void;
}) {
  const lengths = keylensOf(name);
  // A length set outside this list stays selectable.
  const all = keylen && !lengths.includes(keylen) ? [keylen, ...lengths] : lengths;
  return (
    <>
      <Choice label={`Encryption Algorithm${suffix}`} value={name} options={ENCRYPTION_OPTIONS} onChange={(v) => onChange(v as IpsecEncryption, DEFAULT_KEYLEN[v as IpsecEncryption])} />
      {all.length > 0 && (
        <Choice
          label={`${name === 'aes' ? 'Key Length' : 'ICV Length'}${suffix}`}
          value={keylen ?? ''}
          options={all.map((n) => ({ value: n, label: `${n} bits` }))}
          onChange={(v) => onChange(name, Number(v))}
        />
      )}
    </>
  );
}

const rowSx = { display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' } as const;

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Tooltip title={label}>
      <IconButton size="small" aria-label={label} onClick={onClick}><DeleteIcon fontSize="small" /></IconButton>
    </Tooltip>
  );
}

/** The proposals of a phase 1, in the order they are offered. */
export function ProposalList({ value, onChange, showPrf }: { value: IpsecProposal[]; onChange: (value: IpsecProposal[]) => void; showPrf: boolean }) {
  const set = (index: number, change: Partial<IpsecProposal>) => onChange(value.map((p, i) => (i === index ? { ...p, ...change } : p)));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {value.map((p, i) => {
        const suffix = i === 0 ? '' : ` ${i + 1}`;
        return (
          <Box key={i} sx={rowSx}>
            <CipherChoice suffix={suffix} name={p.encryption_algorithm} keylen={p.keylen} onChange={(encryption_algorithm, keylen) => set(i, { encryption_algorithm, keylen })} />
            <Choice label={`Hash Algorithm${suffix}`} value={p.hash_algorithm} options={HASH_OPTIONS} onChange={(v) => set(i, { hash_algorithm: v as IpsecProposal['hash_algorithm'] })} />
            <Choice label={`DH Group${suffix}`} value={p.dhgroup} options={DH_GROUP_OPTIONS} onChange={(v) => set(i, { dhgroup: v as IpsecProposal['dhgroup'] })} />
            {showPrf && <Choice label={`PRF${suffix}`} value={p.prf_algorithm} options={HASH_OPTIONS} onChange={(v) => set(i, { prf_algorithm: v as IpsecProposal['prf_algorithm'] })} />}
            {value.length > 1 && <RemoveButton label={`Remove proposal ${i + 1}`} onClick={() => onChange(value.filter((_, at) => at !== i))} />}
          </Box>
        );
      })}
      <Button size="small" startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => onChange([...value, { ...value[value.length - 1] }])}>
        Add proposal
      </Button>
    </Box>
  );
}
