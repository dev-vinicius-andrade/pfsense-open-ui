import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import DownloadIcon from '@mui/icons-material/Download';
import KeyIcon from '@mui/icons-material/Key';
import DeleteIcon from '@mui/icons-material/Delete';
import DescriptionIcon from '@mui/icons-material/Description';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { useResetMutationsOnOpen } from '@/components/shared/mutationError';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  fetchCertificates,
  createCertificate,
  deleteCertificate,
  systemQueryKeys,
  type Certificate,
} from '@/api/modules/system';
import { CreateCsrDialog, ViewCsrDialog } from './CsrDialogs';
import { certificateQueryKeys, fetchAuthorities, fetchRevocationLists, renewCertificate } from '@/api/modules/certificates';
import { AuthoritiesSection } from './AuthoritiesSection';
import { RevocationSection } from './RevocationSection';
import { CompleteRequestDialog } from './CertificateEditDialogs';
import { PlainField } from './KeyFields';
import { ExportPkcs12Dialog, NewCertificateDialog, SignRequestDialog } from './IssueDialogs';
import { RenewDialog, Section, SectionHeader } from './certificateCommon';
import { fileName, saveFile } from './certificateFiles';

/** A signing request that has no certificate yet. */
const isUnsigned = (cert: Certificate) => Boolean(cert.csr) && !cert.crt;

/** The API's `YYYY-MM-DD HH:MM:SS` is not a format every browser reads without the `T`. */
const toDate = (value: string) => new Date(value.replace(' ', 'T'));

function formatDate(value?: string | null): string {
  if (!value) return '-';
  const date = toDate(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function getCertStatus(cert: Certificate): { label: string; color: 'success' | 'warning' | 'error' | 'default' } {
  if (isUnsigned(cert)) return { label: 'Not Signed', color: 'default' };
  if (!cert.valid_until) return { label: 'Unknown', color: 'default' };
  const expiry = toDate(cert.valid_until);
  const now = new Date();
  const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (daysUntilExpiry < 0) return { label: 'Expired', color: 'error' };
  if (daysUntilExpiry < 30) return { label: 'Expiring Soon', color: 'warning' };
  return { label: 'Valid', color: 'success' };
}

interface CertificatesTabProps {
  config?: Record<string, unknown>;
}

export function CertificatesTab({ config }: CertificatesTabProps) {
  const showCertificates = (config?.showCertificates as boolean) ?? true;
  const showAuthorities = (config?.showAuthorities as boolean) ?? true;
  const showRevocation = (config?.showRevocation as boolean) ?? true;
  const showIssuer = (config?.showIssuer as boolean) ?? true;
  const showExpiration = (config?.showExpiration as boolean) ?? true;
  const queryClient = useQueryClient();
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [csrDialogOpen, setCsrDialogOpen] = useState(false);
  const [viewedRequest, setViewedRequest] = useState<Certificate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Certificate | null>(null);

  const [issuing, setIssuing] = useState<'new' | 'sign' | null>(null);
  const [renewed, setRenewed] = useState<Certificate | null>(null);
  const [exported, setExported] = useState<Certificate | null>(null);
  const [completed, setCompleted] = useState<Certificate | null>(null);

  const authoritiesQuery = useQuery({ queryKey: certificateQueryKeys.authorities, queryFn: fetchAuthorities });
  const listsQuery = useQuery({ queryKey: certificateQueryKeys.revocationLists, queryFn: fetchRevocationLists, enabled: showRevocation });
  const authorities = authoritiesQuery.data ?? [];

  const certsQuery = useQuery({
    queryKey: systemQueryKeys.certificates,
    queryFn: fetchCertificates,
  });

  const importMutation = useMutation({
    mutationFn: createCertificate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.certificates });
      setImportDialogOpen(false);
    },
  });
  useResetMutationsOnOpen(importDialogOpen, importMutation);

  const deleteMutation = useMutation({
    mutationFn: deleteCertificate,
    onSuccess: async () => {
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: systemQueryKeys.certificates });
      setDeleteTarget(null);
    },
  });

  const certificates = certsQuery.data?.data ?? [];

  return (
    <Box>
      {showAuthorities && (
        <AuthoritiesSection authorities={authorities} loading={authoritiesQuery.isLoading} failed={authoritiesQuery.isError} />
      )}

      {showCertificates && (
      <Section>
      <SectionHeader title="Certificates">
        <Button
          variant="outlined"
          startIcon={<UploadFileIcon />}
          onClick={() => setImportDialogOpen(true)}
        >
          Import Certificate
        </Button>
        <Button variant="outlined" onClick={() => setCsrDialogOpen(true)}>
          Create CSR
        </Button>
        <Button variant="outlined" onClick={() => setIssuing('sign')}>
          Sign Request
        </Button>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setIssuing('new')}>
          New Certificate
        </Button>
      </SectionHeader>

      {certsQuery.isLoading && (
        <Box>
          {[...Array(5)].map((_, i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
        </Box>
      )}

      {certsQuery.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load certificates. Please try again.
        </Alert>
      )}

      {!certsQuery.isLoading && !certsQuery.isError && certificates.length === 0 && (
        <EmptyState message="No certificates found." />
      )}

      {!certsQuery.isLoading && !certsQuery.isError && certificates.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                {showIssuer && <TableCell>Issuer</TableCell>}
                <TableCell>Type</TableCell>
                <TableCell>Valid From</TableCell>
                {showExpiration && <TableCell>Expires</TableCell>}
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {certificates.map((cert) => {
                const status = getCertStatus(cert);
                return (
                  <TableRow key={cert.refid}>
                    <TableCell>{cert.descr || cert.refid}</TableCell>
                    {showIssuer && <TableCell>{authorities.find((ca) => ca.refid === cert.caref)?.descr ?? cert.issuer ?? '-'}</TableCell>}
                    <TableCell>
                      <Chip label={cert.type} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>{formatDate(cert.valid_from)}</TableCell>
                    {showExpiration && <TableCell>{formatDate(cert.valid_until)}</TableCell>}
                    <TableCell>
                      <Chip label={status.label} color={status.color} size="small" />
                    </TableCell>
                    <TableCell align="right">
                      {isUnsigned(cert) && (
                        <Tooltip title="View Request">
                          <IconButton size="small" onClick={() => setViewedRequest(cert)}>
                            <DescriptionIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {isUnsigned(cert) && (
                        <Tooltip title="Add Signed Certificate">
                          <IconButton size="small" aria-label={`Complete request ${cert.descr}`} onClick={() => setCompleted(cert)}>
                            <TaskAltIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {!isUnsigned(cert) && (
                        <>
                          <Tooltip title="Export Certificate">
                            <IconButton size="small" aria-label={`Export ${cert.descr}`} onClick={() => saveFile(cert.crt, fileName(cert.descr, 'crt'))}>
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {cert.has_key !== false && (
                            <Tooltip title="Export with Key (PKCS#12)">
                              <IconButton size="small" aria-label={`Export ${cert.descr} with key`} onClick={() => setExported(cert)}>
                                <KeyIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                          <Tooltip title="Renew">
                            <IconButton size="small" aria-label={`Renew ${cert.descr}`} onClick={() => setRenewed(cert)}>
                              <AutorenewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      )}
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(cert)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      </Section>
      )}

      {showRevocation && (
        <RevocationSection
          lists={listsQuery.data ?? []}
          authorities={authorities}
          certificates={certificates}
          loading={listsQuery.isLoading}
          failed={listsQuery.isError}
        />
      )}

      {issuing === 'new' && <NewCertificateDialog authorities={authorities} onClose={() => setIssuing(null)} />}
      {issuing === 'sign' && <SignRequestDialog authorities={authorities} onClose={() => setIssuing(null)} />}
      {renewed && <RenewDialog name={renewed.descr} renew={(o) => renewCertificate(renewed.refid, o)} onClose={() => setRenewed(null)} />}
      {exported && <ExportPkcs12Dialog refid={exported.refid} name={exported.descr} onClose={() => setExported(null)} />}

      {completed && <CompleteRequestDialog request={completed} onClose={() => setCompleted(null)} />}

      {csrDialogOpen && <CreateCsrDialog onClose={() => setCsrDialogOpen(false)} />}
      {viewedRequest?.csr && (
        <ViewCsrDialog
          name={viewedRequest.descr || viewedRequest.refid}
          csr={viewedRequest.csr}
          onClose={() => setViewedRequest(null)}
        />
      )}

      {/* Import Dialog */}
      <Dialog open={importDialogOpen} onClose={() => setImportDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Import Certificate</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={importMutation.error} sx={{ mb: 2 }} />
          <Stack spacing={2} component="form" onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            importMutation.mutate({
              descr: formData.get('name') as string,
              crt: formData.get('certificate') as string,
              prv: formData.get('privateKey') as string || undefined,
              type: 'server',
            });
          }}>
            <PlainField
              name="name"
              label="Certificate Name"
              required
              fullWidth
              size="small"
            />
            <TextField
              name="certificate"
              label="Certificate (PEM)"
              required
              fullWidth
              multiline
              rows={4}
              placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
              slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
            />
            <TextField
              name="privateKey"
              label="Private Key (PEM, optional for import)"
              fullWidth
              multiline
              rows={4}
              placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
              slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
            />
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
              <Button onClick={() => setImportDialogOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={importMutation.isPending}>
                {importMutation.isPending ? 'Importing...' : 'Import Certificate'}
              </Button>
            </Box>
          </Stack>
        </Box>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Certificate"
        message={`Are you sure you want to delete certificate "${deleteTarget?.descr || deleteTarget?.refid}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleteTarget && !deleteMutation.isPending) deleteMutation.mutate(deleteTarget.id); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}