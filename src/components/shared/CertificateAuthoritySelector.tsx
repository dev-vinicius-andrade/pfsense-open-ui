import { useQuery } from '@tanstack/react-query';
import { FormControl, FormHelperText, InputLabel, MenuItem, Select } from '@mui/material';
import { fetchCertificateAuthorities, vpnQueryKeys } from '@/api/modules/vpn';

interface CertificateAuthoritySelectorProps {
  value: string;
  onChange: (refid: string) => void;
  label?: string;
  error?: boolean;
  helperText?: string;
}

/** Same control as `CertificateSelector`, for the CAs, which the API lists separately. */
export function CertificateAuthoritySelector({
  value,
  onChange,
  label = 'Certificate Authority',
  error,
  helperText,
}: CertificateAuthoritySelectorProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: vpnQueryKeys.certificateAuthorities,
    queryFn: fetchCertificateAuthorities,
  });
  const authorities = data?.data ?? [];

  return (
    <FormControl fullWidth error={error || isError} disabled={isLoading}>
      <InputLabel id="certificate-authority-label">{label}</InputLabel>
      <Select labelId="certificate-authority-label" value={value} onChange={(e) => onChange(e.target.value)} label={label}>
        <MenuItem value="">
          <em>-- Select Certificate Authority --</em>
        </MenuItem>
        {/* Keeps the stored CA selected while the list loads or if it no longer lists it. */}
        {value && !authorities.some((ca) => ca.refid === value) && <MenuItem value={value}>{value}</MenuItem>}
        {authorities.map((ca) => (
          <MenuItem key={ca.refid} value={ca.refid}>
            {ca.descr || ca.refid}
          </MenuItem>
        ))}
      </Select>
      {helperText && <FormHelperText>{helperText}</FormHelperText>}
      {isError && <FormHelperText>Failed to load certificate authorities</FormHelperText>}
    </FormControl>
  );
}
