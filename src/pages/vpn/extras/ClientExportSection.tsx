import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import { fetchCertificates, fetchOpenVpnServers, vpnQueryKeys } from '@/api/modules/vpn';
import { EXPORT_TYPES, exportClient, exportFilename, exportRequest } from '@/api/modules/vpnStatus';
import type { FormValues } from '@/api/modules/openui';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { SpecForm, type Field } from '@/components/shared/SpecForm';
import { saveFile } from '@/pages/system/certificateFiles';

const INITIAL: FormValues = {
  server: '', type: 'confinline', username: '', certref: '', useaddr: 'serveraddr', useaddr_hostname: '', verifyservercn: 'auto',
  blockoutsidedns: false, legacy: false, silent: false, bindmode: 'nobind', usepass: false, pass: '', p12encryption: 'high',
  useproxy: false, useproxytype: 'http', proxyaddr: '', proxyport: '', useproxypass: 'none', proxyuser: '', proxypass: '',
  advancedoptions: '',
};

const proxy = (v: FormValues) => v.useproxy === true;
const proxyAuth = (v: FormValues) => proxy(v) && v.useproxypass !== 'none';

export function ClientExportSection() {
  const servers = useQuery({ queryKey: vpnQueryKeys.openvpnServers, queryFn: fetchOpenVpnServers });
  const certificates = useQuery({ queryKey: vpnQueryKeys.certificates, queryFn: fetchCertificates });
  const [values, setValues] = useState(INITIAL);
  const run = useMutation({
    mutationFn: () => exportClient(exportRequest(values)),
    onSuccess: (content) => saveFile(content, exportFilename(String(values.type), values.server)),
  });

  const fields: Field[] = [
    { key: 'server', label: 'Server', type: 'select', required: true, options: (servers.data?.data ?? []).map((s) => [String(s.vpnid), s.description || `Server ${s.vpnid}`]) },
    { key: 'type', label: 'Export type', type: 'select', options: EXPORT_TYPES },
    { key: 'certref', label: 'Client certificate', type: 'select', help: 'For servers that ask for a certificate.', options: [['', 'None'], ...(certificates.data?.data ?? []).map((c): [string, string] => [c.refid, c.descr])] },
    { key: 'username', label: 'User name', help: 'For local database servers with certificates.' },
    { key: 'useaddr', label: 'Host name resolution', type: 'select', options: [['serveraddr', 'Interface IP address'], ['servermagic', 'Automagic multi-WAN IPs'], ['servermagichost', 'Automagic multi-WAN DDNS host names'], ['serverhostname', 'Installation host name'], ['other', 'Other']] },
    { key: 'useaddr_hostname', label: 'Host name or address', required: true, show: (v) => v.useaddr === 'other' },
    { key: 'verifyservercn', label: 'Verify server common name', type: 'select', options: [['auto', 'Automatic'], ['none', 'Do not verify']] },
    { key: 'bindmode', label: 'Local port', type: 'select', options: [['nobind', 'Do not bind'], ['lport0', 'Random'], ['bind', 'Default port']] },
    { key: 'blockoutsidedns', label: 'Block outside DNS', type: 'check' },
    { key: 'legacy', label: 'Legacy client (OpenVPN 2.4)', type: 'check' },
    { key: 'silent', label: 'Silent installer', type: 'check' },
    { key: 'usepass', label: 'Protect the certificate with a password', type: 'check' },
    { key: 'pass', label: 'Certificate password', type: 'password', required: true, show: (v) => v.usepass === true },
    { key: 'p12encryption', label: 'PKCS#12 encryption', type: 'select', options: [['high', 'High'], ['low', 'Low'], ['legacy', 'Legacy']] },
    { key: 'useproxy', label: 'Connect through a proxy', type: 'check' },
    { key: 'useproxytype', label: 'Proxy type', type: 'select', options: [['http', 'HTTP'], ['socks', 'SOCKS']], show: proxy },
    { key: 'proxyaddr', label: 'Proxy address', required: true, show: proxy },
    { key: 'proxyport', label: 'Proxy port', required: true, show: proxy },
    { key: 'useproxypass', label: 'Proxy authentication', type: 'select', options: [['none', 'None'], ['basic', 'Basic'], ['ntlm', 'NTLM']], show: proxy },
    { key: 'proxyuser', label: 'Proxy user', required: true, show: proxyAuth },
    { key: 'proxypass', label: 'Proxy password', type: 'password', required: true, show: proxyAuth },
    { key: 'advancedoptions', label: 'Additional configuration options', type: 'lines' },
  ];
  const incomplete = fields.some((f) => f.required && (!f.show || f.show(values)) && !values[f.key]);

  return (
    <Box sx={{ maxWidth: 640 }}>
      <SpecForm fields={fields} values={values} onChange={(next) => { run.reset(); setValues(next); }} />
      <MutationErrorAlert error={run.error} sx={{ mt: 1 }} />
      <Button variant="contained" size="small" sx={{ mt: 1.5 }} disabled={incomplete || run.isPending} onClick={() => run.mutate()}>
        Download
      </Button>
    </Box>
  );
}
