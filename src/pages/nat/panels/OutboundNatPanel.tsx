import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import {
 Box,
 Button,
 Chip,
 FormControl,
 IconButton,
 InputLabel,
 MenuItem,
 Paper,
 Select,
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
 fetchOutboundNatMappings,
 fetchOutboundNatMode,
 updateOutboundNatMode,
 deleteOutboundNatMapping,
 type NatMode,
} from '@/api/modules/nat';
import { OutboundNatFormDialog } from '../OutboundNatFormDialog';
import { useNatContext } from '../useNatContext';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { NAT_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

const MAPPINGS_QUERY_KEY = ['nat', 'outbound-mappings'];
const MODE_QUERY_KEY = ['nat', 'outbound-mode'];

interface OutboundNatPanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function OutboundNatPanel({ panelId, layout }: OutboundNatPanelProps) {
 const definition = NAT_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
 const config = {
   compactMode: (resolved.compactMode as boolean) ?? false,
   showStatus: (resolved.showStatus as boolean) ?? true,
   showInterface: (resolved.showInterface as boolean) ?? true,
   showProtocol: (resolved.showProtocol as boolean) ?? true,
   showSource: (resolved.showSource as boolean) ?? true,
   showDestination: (resolved.showDestination as boolean) ?? true,
   showTranslation: (resolved.showTranslation as boolean) ?? true,
   showDescription: (resolved.showDescription as boolean) ?? true,
   showModeSelector: (resolved.showModeSelector as boolean) ?? true,
   showRefreshButton: (resolved.showRefreshButton as boolean) ?? true,
   showAddButton: (resolved.showAddButton as boolean) ?? true,
 };
 const queryClient = useQueryClient();
 const { enqueueSnackbar } = useSnackbar();
 const {
 hasPendingChanges,
 setHasPendingChanges,
 obDialogOpen,
 setObDialogOpen,
 obEditingMapping,
 obDeleteTarget,
 setObDeleteTarget,
 handleObCreate,
 handleObEdit,
 } = useNatContext();

 const { data: mappings, isLoading: mappingsLoading, isError: mappingsError, error: mappingsErr, refetch } = useQuery({
 queryKey: MAPPINGS_QUERY_KEY,
 queryFn: fetchOutboundNatMappings,
 });

 const { data: natMode, isLoading: modeLoading } = useQuery({
 queryKey: MODE_QUERY_KEY,
 queryFn: fetchOutboundNatMode,
 });

 const modeMutation = useMutation({
 mutationFn: (mode: NatMode) => updateOutboundNatMode(mode),
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: MODE_QUERY_KEY });
 setHasPendingChanges(true);
 },
 });

 const deleteMutation = useMutation({
 mutationFn: (id: number) => deleteOutboundNatMapping(id),
 onSuccess: async () => {
 setHasPendingChanges(true);
 // Ids are positions: keep the list out of reach until it is reloaded.
 await queryClient.invalidateQueries({ queryKey: MAPPINGS_QUERY_KEY });
 setObDeleteTarget(null);
 },
 onError: (error: unknown) => {
 enqueueSnackbar(getErrorMessage(error, 'Failed to delete outbound NAT mapping'), { variant: 'error' });
 },
 });

 const applyChanges = useApplyChanges({
 endpoint: '/firewall/apply',
 invalidateKeys: [MAPPINGS_QUERY_KEY, MODE_QUERY_KEY],
 onSuccess: () => setHasPendingChanges(false),
 });

 const handleModeChange = useCallback(
 (event: { target: { value: string } }) => {
 modeMutation.mutate(event.target.value as NatMode);
 },
 [modeMutation],
 );

 const modeDescription: Record<NatMode, string> = {
 automatic: 'Outbound NAT is managed automatically by pfSense.',
 hybrid: 'Automatic rules apply first, then manual rules below.',
 advanced: 'Only manually defined rules below are used for outbound NAT.',
 disabled: 'No outbound NAT is done.',
 };

 if (mappingsLoading || modeLoading) {
 return (
 <Box data-panel-id={panelId}>
 <Paper sx={{ p: 2 }}>
 {[...Array(5)].map((_, i) => (
 <Skeleton key={i} height={48} sx={{ mb: 1 }} />
 ))}
 </Paper>
 </Box>
 );
 }

 if (mappingsError) {
 return (
 <Box data-panel-id={panelId}>
 <Paper sx={{ p: 4, textAlign: 'center' }}>
 <Typography color="error" sx={{ mb: 2 }}>
 Failed to load outbound NAT:{' '}
 {mappingsErr instanceof Error ? mappingsErr.message : 'Unknown error'}
 </Typography>
 <Button variant="outlined" onClick={() => void refetch()}>
 Retry
 </Button>
 </Paper>
 </Box>
 );
 }

 return (
 <Box data-panel-id={panelId} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
 <PendingChangesBanner
 hasChanges={hasPendingChanges}
 onApply={() => applyChanges.mutate()}
 isApplying={applyChanges.isPending}
 />

 {config.showModeSelector && (
 <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, flexWrap: 'wrap' }}>
 <FormControl size="small" sx={{ minWidth: 180 }}>
 <InputLabel id="nat-mode-label">NAT Mode</InputLabel>
 <Select
 labelId="nat-mode-label"
 value={natMode ?? 'automatic'}
 label="NAT Mode"
 onChange={handleModeChange}
 disabled={modeMutation.isPending || applyChanges.isPending}
 >
 <MenuItem value="automatic">Automatic</MenuItem>
 <MenuItem value="hybrid">Hybrid</MenuItem>
 <MenuItem value="advanced">Manual</MenuItem>
 <MenuItem value="disabled">Disabled</MenuItem>
 </Select>
 </FormControl>
 <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
 {modeDescription[natMode ?? 'automatic']}
 </Typography>
 </Box>
 )}

 {(config.showRefreshButton || config.showAddButton) && (
 <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mb: 2 }}>
 {config.showRefreshButton && (
 <Button startIcon={<RefreshIcon />} onClick={() => void refetch()} disabled={mappingsLoading}>
 Refresh
 </Button>
 )}
 {config.showAddButton && (
 <Button variant="contained" startIcon={<AddIcon />} onClick={handleObCreate}>
 Add Mapping
 </Button>
 )}
 </Box>
 )}

 {(mappings ?? []).length === 0 ? (
 <Paper>
 <EmptyState message="No outbound NAT mappings configured." />
 </Paper>
 ) : (
 <TableContainer component={Paper}>
 <Table size="small" sx={config.compactMode ? { '& td, & th': { py: 0.25 } } : undefined}>
 <TableHead>
 <TableRow>
 {config.showStatus && <TableCell sx={{ width: 80 }}>Status</TableCell>}
 {config.showInterface && <TableCell>Interface</TableCell>}
 {config.showProtocol && <TableCell>Protocol</TableCell>}
 {config.showSource && <TableCell>Source</TableCell>}
 {config.showDestination && <TableCell>Destination</TableCell>}
 {config.showTranslation && <TableCell>Translation</TableCell>}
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
 {config.showProtocol && (
 <TableCell>{mapping.protocol.toUpperCase()}</TableCell>
 )}
 {config.showSource && (
 <TableCell>
 <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
 {mapping.source || '*'}
 {mapping.sourceport ? `:${mapping.sourceport}` : ''}
 </Typography>
 </TableCell>
 )}
 {config.showDestination && (
 <TableCell>
 <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
 {mapping.destination || '*'}
 {mapping.destport ? `:${mapping.destport}` : ''}
 </Typography>
 </TableCell>
 )}
 {config.showTranslation && (
 <TableCell>
 <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
 {mapping.nonat ? 'Do not NAT' : `${mapping.target}${mapping.targetport ? `:${mapping.targetport}` : ''}`}
 </Typography>
 </TableCell>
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
 <IconButton size="small" onClick={() => handleObEdit(mapping)} aria-label="Edit mapping">
 <EditIcon fontSize="small" />
 </IconButton>
 </Tooltip>
 <Tooltip title="Delete">
 <IconButton size="small" color="error" onClick={() => setObDeleteTarget(mapping)} aria-label="Delete mapping">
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

 <OutboundNatFormDialog
 open={obDialogOpen}
 onClose={() => setObDialogOpen(false)}
 initialValues={obEditingMapping}
 queryKeyToInvalidate={MAPPINGS_QUERY_KEY}
 onSaved={() => setHasPendingChanges(true)}
 />

 <ConfirmDialog
 open={obDeleteTarget !== null}
 title="Delete Outbound NAT Mapping"
 message="Are you sure you want to delete this outbound NAT mapping?"
 confirmLabel="Delete"
 destructive
 onConfirm={() => {
 if (obDeleteTarget && !deleteMutation.isPending) deleteMutation.mutate(obDeleteTarget.id);
 }}
 onCancel={() => setObDeleteTarget(null)}
 />
 </Box>
 );
}