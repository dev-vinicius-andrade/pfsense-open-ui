import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import {
 Box,
 Button,
 Chip,
 IconButton,
 Paper,
 Skeleton,
 Table,
 TableBody,
 TableCell,
 TableContainer,
 TableHead,
 TableRow,
 Tooltip,
 Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { getErrorMessage } from '@/utils/errorMessage';
import {
 fetchOneToOneNatMappings,
 deleteOneToOneNatMapping,
} from '@/api/modules/nat';
import { OneToOneNatFormDialog } from '../OneToOneNatFormDialog';
import { useNatContext } from '../useNatContext';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { NAT_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

const QUERY_KEY = ['nat', 'one-to-one-mappings'];

interface OneToOneNatPanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function OneToOneNatPanel({ panelId, layout }: OneToOneNatPanelProps) {
 const definition = NAT_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
 const config = {
   compactMode: (resolved.compactMode as boolean) ?? false,
   showStatus: (resolved.showStatus as boolean) ?? true,
   showInterface: (resolved.showInterface as boolean) ?? true,
   showExternalIp: (resolved.showExternalIp as boolean) ?? true,
   showInternalIp: (resolved.showInternalIp as boolean) ?? true,
   showDestination: (resolved.showDestination as boolean) ?? true,
   showDescription: (resolved.showDescription as boolean) ?? true,
   showRefreshButton: (resolved.showRefreshButton as boolean) ?? true,
   showAddButton: (resolved.showAddButton as boolean) ?? true,
 };
 const queryClient = useQueryClient();
 const { enqueueSnackbar } = useSnackbar();
 const {
 hasPendingChanges,
 setHasPendingChanges,
 otoDialogOpen,
 setOtoDialogOpen,
 otoEditingMapping,
 otoDeleteTarget,
 setOtoDeleteTarget,
 handleOtoCreate,
 handleOtoEdit,
 } = useNatContext();

 const { data: mappings, isLoading, isError, error, refetch } = useQuery({
 queryKey: QUERY_KEY,
 queryFn: fetchOneToOneNatMappings,
 });

 const deleteMutation = useMutation({
 mutationFn: (id: number) => deleteOneToOneNatMapping(id),
 onSuccess: async () => {
 setHasPendingChanges(true);
 // Ids are positions: keep the list out of reach until it is reloaded.
 await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
 setOtoDeleteTarget(null);
 },
 onError: (error: unknown) => {
 enqueueSnackbar(getErrorMessage(error, 'Failed to delete 1:1 NAT mapping'), { variant: 'error' });
 },
 });

 const applyChanges = useApplyChanges({
 endpoint: '/firewall/apply',
 invalidateKeys: [QUERY_KEY],
 onSuccess: () => setHasPendingChanges(false),
 });

 return (
 <Box data-panel-id={panelId} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
 <PendingChangesBanner
 hasChanges={hasPendingChanges}
 onApply={() => applyChanges.mutate()}
 isApplying={applyChanges.isPending}
 />

 {(config.showRefreshButton || config.showAddButton) && (
 <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mb: 2 }}>
 {config.showRefreshButton && (
 <Button startIcon={<RefreshIcon />} onClick={() => void refetch()} disabled={isLoading}>
 Refresh
 </Button>
 )}
 {config.showAddButton && (
 <Button variant="contained" startIcon={<AddIcon />} onClick={handleOtoCreate}>
 Add Mapping
 </Button>
 )}
 </Box>
 )}

 {isLoading && (
 <Paper sx={{ p: 2 }}>
 {[...Array(5)].map((_, i) => (
 <Skeleton key={i} height={48} sx={{ mb: 1 }} />
 ))}
 </Paper>
 )}

 {isError && (
 <Paper sx={{ p: 4, textAlign: 'center' }}>
 <Typography color="error" sx={{ mb: 2 }}>
 Failed to load 1:1 NAT mappings:{' '}
 {error instanceof Error ? error.message : 'Unknown error'}
 </Typography>
 <Button variant="outlined" onClick={() => void refetch()}>
 Retry
 </Button>
 </Paper>
 )}

 {!isLoading && !isError && (mappings ?? []).length === 0 && (
 <Paper>
 <EmptyState message="No 1:1 NAT mappings configured. Add a mapping to get started." />
 </Paper>
 )}

 {!isLoading && !isError && (mappings ?? []).length > 0 && (
 <TableContainer component={Paper}>
 <Table size="small" sx={config.compactMode ? { '& td, & th': { py: 0.25 } } : undefined}>
 <TableHead>
 <TableRow>
 {config.showStatus && <TableCell sx={{ width: 80 }}>Status</TableCell>}
 {config.showInterface && <TableCell>Interface</TableCell>}
 {config.showExternalIp && <TableCell>External IP</TableCell>}
 {config.showInternalIp && <TableCell>Internal IP</TableCell>}
 {config.showDestination && <TableCell>Destination</TableCell>}
 {config.showDescription && <TableCell>Description</TableCell>}
 <TableCell align="right">Actions</TableCell>
 </TableRow>
 </TableHead>
 <TableBody>
 {(mappings ?? []).map((mapping) => (
 <TableRow key={mapping.id}>
 {config.showStatus && (
 <TableCell>
 <Chip
 label={mapping.disabled ? 'Disabled' : 'Enabled'}
 color={mapping.disabled ? 'default' : 'success'}
 size="small"
 variant="outlined"
 />
 </TableCell>
 )}
 {config.showInterface && (
 <TableCell>{mapping.interface.toUpperCase()}</TableCell>
 )}
 {config.showExternalIp && (
 <TableCell>{mapping.external}</TableCell>
 )}
 {config.showInternalIp && (
 <TableCell>{mapping.source}</TableCell>
 )}
 {config.showDestination && (
 <TableCell>{mapping.destination || '*'}</TableCell>
 )}
 {config.showDescription && (
 <TableCell>
 <Typography variant="body2" noWrap sx={{ maxWidth: 200 }} title={mapping.descr}>
 {mapping.descr || '-'}
 </Typography>
 </TableCell>
 )}
 <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
 <Tooltip title="Edit">
 <IconButton size="small" onClick={() => handleOtoEdit(mapping)} aria-label="Edit mapping">
 <EditIcon fontSize="small" />
 </IconButton>
 </Tooltip>
 <Tooltip title="Delete">
 <IconButton
 size="small"
 color="error"
 onClick={() => setOtoDeleteTarget(mapping)}
 aria-label="Delete mapping"
 >
 <DeleteIcon fontSize="small" />
 </IconButton>
 </Tooltip>
 </TableCell>
 </TableRow>
 ))}
 </TableBody>
 </Table>
 </TableContainer>
 )}

 <OneToOneNatFormDialog
 open={otoDialogOpen}
 onClose={() => setOtoDialogOpen(false)}
 initialValues={otoEditingMapping}
 queryKeyToInvalidate={QUERY_KEY}
 onSaved={() => setHasPendingChanges(true)}
 />

 <ConfirmDialog
 open={otoDeleteTarget !== null}
 title="Delete 1:1 NAT Mapping"
 message={`Are you sure you want to delete the 1:1 NAT mapping for ${otoDeleteTarget?.external}?`}
 confirmLabel="Delete"
 destructive
 onConfirm={() => {
 if (otoDeleteTarget && !deleteMutation.isPending) deleteMutation.mutate(otoDeleteTarget.id);
 }}
 onCancel={() => setOtoDeleteTarget(null)}
 />
 </Box>
 );
}