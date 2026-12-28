import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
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
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import SaveIcon from '@mui/icons-material/Save';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { StatusChip } from '@/components/shared/StatusChip';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { DhcpSettingsForm } from './DhcpSettingsForm';
import { DhcpServerExtras } from './DhcpServerExtras';
import { ClientOptions, Group, LeaseTimes, Row } from './dhcpFields';
import { dhcpFields, inUse } from './dhcpFieldSet';
import {
  fetchDhcpServers,
  updateDhcpServer,
  createDhcpServer,
  fetchDhcpStaticMappings,
  createDhcpStaticMapping,
  updateDhcpStaticMapping,
  deleteDhcpStaticMapping,
  fetchDhcpLeases,
  retryUnlessClientError,
  servicesQueryKeys,
  type DhcpServerConfig,
  type DhcpStaticMapping,
  type DhcpStaticMappingCreateInput,
} from '@/api/modules/services';
import { fetchInterfaces } from '@/api/modules/interfaces';

// --- Static Mapping Form ---

interface StaticMappingFormProps {
  initialData?: DhcpStaticMapping | null;
  selectedInterface: string;
  onSubmit: (data: DhcpStaticMappingCreateInput) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

function StaticMappingForm({
  initialData,
  selectedInterface,
  onSubmit,
  onCancel,
  isSubmitting,
}: StaticMappingFormProps) {
  const [macAddress, setMacAddress] = useState(initialData?.mac_address ?? '');
  const [ipAddress, setIpAddress] = useState(initialData?.ip_address ?? '');
  const [hostname, setHostname] = useState(initialData?.hostname ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');

  // The optional part: identity extras and server options for this one device.
  const [extra, setExtra] = useState<Partial<DhcpStaticMappingCreateInput>>(() => {
    if (!initialData) return {};
    const { id: _id, mac_address: _m, ip_address: _i, hostname: _h, description: _d, interface: _n, ...rest } = initialData;
    return rest;
  });
  const change = (field: string, next: unknown) => setExtra((prev) => ({ ...prev, [field]: next }));
  const f = dhcpFields(extra, change);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...extra,
      mac_address: macAddress,
      ip_address: ipAddress,
      hostname: hostname || undefined,
      description: description || undefined,
      interface: selectedInterface,
    });
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        label="MAC Address"
        value={macAddress}
        onChange={(e) => setMacAddress(e.target.value)}
        required
        fullWidth
        placeholder="00:11:22:33:44:55"
      />
      <TextField
        label="IP Address"
        value={ipAddress}
        onChange={(e) => setIpAddress(e.target.value)}
        required
        fullWidth
        placeholder="192.168.1.100"
      />
      <TextField
        label="Hostname"
        value={hostname}
        onChange={(e) => setHostname(e.target.value)}
        fullWidth
      />
      <TextField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        fullWidth
      />
      <Box>
        <Group
          title="Options for this device"
          gap={2}
          inUse={inUse(extra, 'cid', 'arp_table_static_entry', 'gateway', 'domain_name', 'domainsearchlist', 'dns_servers', 'winsserver', 'ntpserver')}
        >
          <Row>{f.text('cid', 'Client Identifier')}</Row>
          {f.flag('arp_table_static_entry', 'Static ARP entry')}
          <ClientOptions value={extra} onChange={change} />
          <LeaseTimes value={extra} onChange={change} inherits />
        </Group>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save'}
        </Button>
      </Box>
    </Box>
  );
}

// --- Main Component ---

interface DhcpServerTabProps {
  config?: Record<string, unknown>;
}

export function DhcpServerTab({ config }: DhcpServerTabProps = {}) {
  const showLeases = (config?.showLeases as boolean | undefined) ?? true;
  const showStaticMappings = (config?.showStaticMappings as boolean | undefined) ?? true;
  const compactMode = (config?.compactMode as boolean | undefined) ?? false;
  const queryClient = useQueryClient();
  const [chosenInterface, setSelectedInterface] = useState('');
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState<DhcpStaticMapping | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DhcpStaticMapping | null>(null);

  // --- Queries ---

  const {
    data: serversData,
    isLoading: serversLoading,
    isError: serversError,
    refetch: refetchServers,
  } = useQuery({
    queryKey: servicesQueryKeys.dhcpServers,
    queryFn: fetchDhcpServers,
    retry: retryUnlessClientError,
  });

  const { data: assigned } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });

  const servers = serversData?.data ?? [];
  // An interface can serve DHCP once it has a static address and no gateway of its own, with or without settings yet.
  const withoutSettings = (assigned ?? [])
    .filter((i) => i.ipv4_type === 'static' && !i.ipv4_gateway && !servers.some((s) => s.interface === i.id))
    .map((i) => i.id);
  const interfaces = [...servers.map((s) => s.interface), ...withoutSettings];
  const nameOf = (id: string) => assigned?.find((i) => i.id === id)?.descr || id.toUpperCase();
  // Until the user picks one, use the first configured server (a box may have no `lan`).
  const selectedInterface = chosenInterface || interfaces[0] || '';
  const currentConfig = servers.find((s) => s.interface === selectedInterface);

  const {
    data: mappingsData,
    isLoading: mappingsLoading,
  } = useQuery({
    queryKey: servicesQueryKeys.dhcpStaticMappings,
    queryFn: fetchDhcpStaticMappings,
    // Only the table shows them: a hidden table needs no request.
    enabled: showStaticMappings,
    retry: retryUnlessClientError,
  });

  const staticMappings = (mappingsData?.data ?? []).filter(
    (m) => m.interface === selectedInterface,
  );

  const {
    data: leasesData,
    isLoading: leasesLoading,
    refetch: refetchLeases,
  } = useQuery({
    queryKey: servicesQueryKeys.dhcpLeases,
    queryFn: fetchDhcpLeases,
    refetchInterval: 30000,
    // No polling for a table that is not shown.
    enabled: showLeases,
    retry: retryUnlessClientError,
  });

  const activeLeases = (leasesData?.data ?? []).filter(
    (l) => l.interface === selectedInterface && l.status === 'active',
  );

  // --- Local config state ---

  const [localConfig, setLocalConfig] = useState<Partial<DhcpServerConfig>>({});

  const handleConfigChange = (field: keyof DhcpServerConfig, value: unknown) => {
    setLocalConfig((prev) => ({ ...prev, [field]: value }));
  };

  // --- Mutations ---

  const saveConfigMutation = useMutation({
    mutationFn: () =>
      currentConfig
        ? updateDhcpServer(selectedInterface, localConfig)
        : createDhcpServer(selectedInterface, localConfig),
    onSuccess: async () => {
      setHasPendingChanges(true);
      // Reload first: until then a second save would try to create the settings again.
      await queryClient.invalidateQueries({ queryKey: servicesQueryKeys.dhcpServers });
      setLocalConfig({});
    },
  });

  const createMappingMutation = useMutation({
    mutationFn: createDhcpStaticMapping,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.dhcpStaticMappings });
      setMappingDialogOpen(false);
      setEditingMapping(null);
      setHasPendingChanges(true);
    },
  });

  const updateMappingMutation = useMutation({
    mutationFn: ({ mapping, input }: { mapping: DhcpStaticMapping; input: DhcpStaticMappingCreateInput }) =>
      updateDhcpStaticMapping(mapping, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.dhcpStaticMappings });
      setMappingDialogOpen(false);
      setEditingMapping(null);
      setHasPendingChanges(true);
    },
  });

  const deleteMappingMutation = useMutation({
    mutationFn: deleteDhcpStaticMapping,
    onSuccess: async () => {
      setHasPendingChanges(true);
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: servicesQueryKeys.dhcpStaticMappings });
      setDeleteTarget(null);
    },
  });

  const applyChanges = useApplyChanges({
    endpoint: '/services/dhcp_server/apply',
    invalidateKeys: [
      [...servicesQueryKeys.dhcpServers],
      [...servicesQueryKeys.dhcpStaticMappings],
      [...servicesQueryKeys.dhcpAddressPools],
      [...servicesQueryKeys.dhcpCustomOptions],
      [...servicesQueryKeys.dhcpLeases],
    ],
    onSuccess: () => setHasPendingChanges(false),
  });

  // --- Handlers ---

  const handleMappingSubmit = useCallback(
    (formData: DhcpStaticMappingCreateInput) => {
      if (editingMapping) {
        updateMappingMutation.mutate({ mapping: editingMapping, input: formData });
      } else {
        createMappingMutation.mutate(formData);
      }
    },
    [editingMapping, createMappingMutation, updateMappingMutation],
  );

  const isSubmitting = createMappingMutation.isPending || updateMappingMutation.isPending;

  // --- Render ---

  if (serversLoading) {
    return (
      <Paper sx={{ p: 3 }}>
        <Skeleton height={48} sx={{ mb: 2 }} />
        <Skeleton height={200} />
      </Paper>
    );
  }

  if (serversError) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>
          Failed to load DHCP server configuration.
        </Typography>
        <Button variant="outlined" onClick={() => refetchServers()}>
          Retry
        </Button>
      </Paper>
    );
  }

  const effectiveConfig = { ...currentConfig, ...localConfig };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PendingChangesBanner
        hasChanges={hasPendingChanges}
        onApply={() => applyChanges.mutate()}
        isApplying={applyChanges.isPending}
      />

      {/* Interface Selector */}
      <Paper sx={{ p: 3 }}>
        <FormControl sx={{ minWidth: 200 }}>
          <InputLabel id="dhcp-interface-label">Interface</InputLabel>
          <Select
            labelId="dhcp-interface-label"
            value={selectedInterface}
            label="Interface"
            onChange={(e) => {
              setSelectedInterface(e.target.value);
              setLocalConfig({});
            }}
          >
            {interfaces.map((iface) => (
              <MenuItem key={iface} value={iface}>
                {nameOf(iface)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {interfaces.length === 0 && assigned && (
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            No interface can serve DHCP yet: one needs a static IPv4 address and no gateway.
          </Typography>
        )}
      </Paper>

      {/* DHCP Settings Form */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          DHCP Server Settings
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: compactMode ? 1.5 : 2 }}>
          <DhcpSettingsForm
            // A new interface starts with fresh fields.
            key={selectedInterface}
            value={effectiveConfig}
            iface={assigned?.find((i) => i.id === selectedInterface)}
            gap={compactMode ? 1.5 : 2}
            onChange={handleConfigChange}
          />
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={() => saveConfigMutation.mutate()}
              disabled={saveConfigMutation.isPending || !selectedInterface || Object.keys(localConfig).length === 0}
            >
              {saveConfigMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* Static Mappings */}
      {showStaticMappings && (
      <Paper sx={{ p: compactMode ? 2 : 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Static Mappings</Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            // A mapping belongs to the interface's settings, which have to be saved first.
            disabled={!currentConfig}
            onClick={() => {
              setEditingMapping(null);
              setMappingDialogOpen(true);
            }}
          >
            Add Mapping
          </Button>
        </Box>

        {mappingsLoading ? (
          <Skeleton height={120} />
        ) : staticMappings.length === 0 ? (
          <EmptyState message="No static mappings configured for this interface." />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>MAC Address</TableCell>
                  <TableCell>IP Address</TableCell>
                  <TableCell>Hostname</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {staticMappings.map((mapping) => (
                  <TableRow key={mapping.id}>
                    <TableCell>{mapping.mac_address}</TableCell>
                    <TableCell>{mapping.ip_address}</TableCell>
                    <TableCell>{mapping.hostname || '-'}</TableCell>
                    <TableCell>{mapping.description || '-'}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setEditingMapping(mapping);
                            setMappingDialogOpen(true);
                          }}
                          aria-label="Edit mapping"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(mapping)}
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
      </Paper>
      )}

      {currentConfig && (
        <DhcpServerExtras key={selectedInterface} iface={selectedInterface} onChanged={() => setHasPendingChanges(true)} />
      )}

      {/* Active Leases */}
      {showLeases && (
      <Paper sx={{ p: compactMode ? 2 : 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Active Leases</Typography>
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => refetchLeases()}
            disabled={leasesLoading}
          >
            Refresh
          </Button>
        </Box>

        {leasesLoading ? (
          <Skeleton height={120} />
        ) : activeLeases.length === 0 ? (
          <EmptyState message="No active leases on this interface." />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>IP Address</TableCell>
                  <TableCell>MAC Address</TableCell>
                  <TableCell>Hostname</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Starts</TableCell>
                  <TableCell>Ends</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {activeLeases.map((lease) => (
                  <TableRow key={`${lease.ip_address}-${lease.mac_address}`}>
                    <TableCell>{lease.ip_address}</TableCell>
                    <TableCell>{lease.mac_address}</TableCell>
                    <TableCell>{lease.hostname || '-'}</TableCell>
                    <TableCell>
                      <StatusChip status={lease.status === 'active' ? 'online' : 'offline'} />
                    </TableCell>
                    <TableCell>{lease.starts}</TableCell>
                    <TableCell>{lease.ends}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
      )}

      {/* Static Mapping Dialog */}
      <Dialog
        open={mappingDialogOpen}
        onClose={() => setMappingDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editingMapping ? 'Edit Static Mapping' : 'Add Static Mapping'}
        </DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <StaticMappingForm
            initialData={editingMapping}
            selectedInterface={selectedInterface}
            onSubmit={handleMappingSubmit}
            onCancel={() => setMappingDialogOpen(false)}
            isSubmitting={isSubmitting}
          />
        </Box>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Static Mapping"
        message={`Are you sure you want to delete the mapping for "${deleteTarget?.mac_address}"? This change will be pending until applied.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget && !deleteMappingMutation.isPending) deleteMappingMutation.mutate(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}