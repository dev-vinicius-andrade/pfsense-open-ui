import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardActionArea,
  Grid,
  Typography,
  Skeleton,
  Alert,
  IconButton,
  Tooltip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { StatusChip } from '@/components/shared/StatusChip';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  fetchInterfaces,
  deleteInterface,
} from '@/api/modules/interfaces';
import type { InterfaceConfig } from '@/api/modules/interfaces';
import { getErrorMessage } from '@/utils/errorMessage';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { INTERFACES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

function mapStatus(status?: string): 'online' | 'offline' | 'warning' | 'unknown' {
  if (status === 'up') return 'online';
  if (status === 'down' || status === 'no carrier') return 'offline';
  return 'unknown';
}

interface InterfaceListInnerProps {
  config: Record<string, unknown>;
}

function InterfaceListInner({ config }: InterfaceListInnerProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [deleteTarget, setDeleteTarget] = useState<InterfaceConfig | null>(null);

  const layoutStyle = (config.layout as 'cards' | 'table') ?? 'cards';
  const showStatus = (config.showStatus as boolean) ?? true;
  const showIP = (config.showIP as boolean) ?? true;
  const showMAC = (config.showMAC as boolean) ?? false;
  const showMTU = (config.showMTU as boolean) ?? false;
  const showMedia = (config.showMedia as boolean) ?? false;
  const compactMode = (config.compactMode as boolean) ?? false;

  const { data: interfaces, isLoading, error, refetch } = useQuery({
    queryKey: ['interfaces'],
    queryFn: fetchInterfaces,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteInterface(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['interfaces'] });
      setDeleteTarget(null);
    },
    onError: (error: unknown) => {
      enqueueSnackbar(getErrorMessage(error, 'Failed to delete interface'), { variant: 'error' });
    },
  });

  if (isLoading) {
    return (
      <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Grid container spacing={compactMode ? 1 : 3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Card>
                <CardContent>
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" sx={{ mt: 1 }} />
                  <Skeleton variant="rounded" height={32} sx={{ mt: 2 }} />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Paper>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
          Failed to load interfaces. Please try again.
        </Alert>
      </Paper>
    );
  }

  const renderTableLayout = () => (
    <TableContainer component={Paper} variant="outlined">
      <Table size={compactMode ? 'small' : 'medium'}>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>Interface</TableCell>
            {showStatus && <TableCell>Status</TableCell>}
            {showIP && <TableCell>IPv4</TableCell>}
            {showMAC && <TableCell>MAC</TableCell>}
            {showMTU && <TableCell>MTU</TableCell>}
            {showMedia && <TableCell>Media</TableCell>}
            <TableCell>Enabled</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {interfaces?.map((iface) => (
            <TableRow
              key={iface.id}
              hover
              sx={{ cursor: 'pointer' }}
              onClick={() => navigate(`/interfaces/${iface.id}/edit`)}
            >
              <TableCell sx={{ fontWeight: 600 }}>{iface.descr || iface.id}</TableCell>
              <TableCell>{iface.if}</TableCell>
              {showStatus && (
                <TableCell>
                  <StatusChip status={mapStatus(iface.status)} />
                </TableCell>
              )}
              {showIP && (
                <TableCell>
                  {iface.ipv4_type !== 'none'
                    ? `${iface.ipv4_type}${iface.ipv4_address ? ` (${iface.ipv4_address})` : ''}`
                    : '-'}
                </TableCell>
              )}
              {showMAC && <TableCell>{String((iface as unknown as Record<string, unknown>).mac ?? '-')}</TableCell>}
              {showMTU && <TableCell>{String((iface as unknown as Record<string, unknown>).mtu ?? '-')}</TableCell>}
              {showMedia && <TableCell>{String((iface as unknown as Record<string, unknown>).media ?? '-')}</TableCell>}
              <TableCell>
                <Typography variant="caption" color={iface.enable ? 'success.main' : 'text.disabled'}>
                  {iface.enable ? 'Yes' : 'No'}
                </Typography>
              </TableCell>
              <TableCell align="right">
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate(`/interfaces/${iface.id}/edit`); }}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget(iface); }}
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
  );

  const renderCardsLayout = () => (
    <Grid container spacing={compactMode ? 1 : 3}>
      {interfaces?.map((iface) => (
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={iface.id}>
          <Card variant="outlined">
            <CardActionArea onClick={() => navigate(`/interfaces/${iface.id}/edit`)}>
              <CardContent sx={compactMode ? { py: 1, '&:last-child': { pb: 1 } } : undefined}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: compactMode ? 0.5 : 1 }}>
                  <Typography variant={compactMode ? 'body2' : 'subtitle1'} sx={{ fontWeight: 600 }}>
                    {iface.descr || iface.id}
                  </Typography>
                  {showStatus && <StatusChip status={mapStatus(iface.status)} />}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {iface.if}
                </Typography>
                {showIP && iface.ipv4_type !== 'none' && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    IPv4: {iface.ipv4_type}
                    {iface.ipv4_address ? ` (${iface.ipv4_address})` : ''}
                  </Typography>
                )}
                {showMAC && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    MAC: {String((iface as unknown as Record<string, unknown>).mac ?? '-')}
                  </Typography>
                )}
                {showMTU && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    MTU: {String((iface as unknown as Record<string, unknown>).mtu ?? '-')}
                  </Typography>
                )}
                {showMedia && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Media: {String((iface as unknown as Record<string, unknown>).media ?? '-')}
                  </Typography>
                )}
                {iface.enable ? (
                  <Typography variant="caption" color="success.main" sx={{ mt: compactMode ? 0.5 : 1, display: 'block' }}>
                    Enabled
                  </Typography>
                ) : (
                  <Typography variant="caption" color="text.disabled" sx={{ mt: compactMode ? 0.5 : 1, display: 'block' }}>
                    Disabled
                  </Typography>
                )}
              </CardContent>
            </CardActionArea>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: compactMode ? 0.5 : 1, borderTop: 1, borderColor: 'divider' }}>
              <Tooltip title="Edit">
                <IconButton size="small" onClick={() => navigate(`/interfaces/${iface.id}/edit`)}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => setDeleteTarget(iface)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  return (
    <>
      {interfaces && interfaces.length > 0 ? (
        layoutStyle === 'table' ? renderTableLayout() : renderCardsLayout()
      ) : (
        <EmptyState message="No interfaces assigned. Click 'Assign Interface' to get started." />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Interface"
        message={`Are you sure you want to delete interface "${deleteTarget?.descr || deleteTarget?.id}"? This will require applying changes and may cause connectivity loss.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            void deleteMutation.mutate(deleteTarget.id);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

interface InterfaceListPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function InterfaceListPanel({ panelId, layout }: InterfaceListPanelProps) {
  const navigate = useNavigate();
  const definition = INTERFACES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    layout: (resolved.layout as 'cards' | 'table') ?? 'cards',
    showStatus: (resolved.showStatus as boolean) ?? true,
    showIP: (resolved.showIP as boolean) ?? true,
    showMAC: (resolved.showMAC as boolean) ?? false,
    showMTU: (resolved.showMTU as boolean) ?? false,
    showMedia: (resolved.showMedia as boolean) ?? false,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/interfaces/new')}
        >
          Assign Interface
        </Button>
      </Box>
      <InterfaceListInner config={config} />
    </Box>
  );
}