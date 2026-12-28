import { useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { useSnackbar } from 'notistack';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import RuleIcon from '@mui/icons-material/Rule';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import EditIcon from '@mui/icons-material/Edit';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getErrorMessage } from '@/utils/errorMessage';
import {
  fetchFirewallRules,
  updateFirewallRule,
  moveFirewallRule,
  firewallQueryKeys,
  type FirewallRule,
} from '@/api/modules/firewall';
import { useFirewallRuleContext } from '../useFirewallRuleContext';
import { FLOATING_TAB_KEY, IFACE_PARAM, resolveActiveInterfaceTab } from '../activeInterfaceTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { FIREWALL_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';
import { describeAddress } from '@/utils/filterAddress';
import type { InterfaceConfig } from '@/api/modules/interfaces';


// --- Action Chip Colors ---

const actionColorMap: Record<string, 'success' | 'error' | 'warning'> = {
  pass: 'success',
  block: 'error',
  reject: 'warning',
};

// --- Column widths ---
// Fixed table layout: these columns keep their width, the rest (source, destination,
// description) share what is left, so the table never scrolls sideways at 1280px.
const COL = {
  handle: 40,
  status: 136,
  action: 84,
  protocol: 84,
  port: 96,
  gateway: 120,
  schedule: 120,
  actions: 116,
} as const;

// Text in a fixed-width cell: one line, ellipsis, full value on hover.
const cellText = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

// --- Helper Functions ---

function formatAddress(type: string, address?: string, invert?: boolean, interfaces?: InterfaceConfig[]): string {
  if (type === 'any') return 'Any';
  const not = invert ? 'not ' : '';
  if (type === 'builtin' && address) return not + describeAddress(address, interfaces);
  if (type === 'alias') return address ? `${not}Alias: ${address}` : 'Alias';
  return address ? not + address : '-';
}

function filterRulesByInterface(rules: FirewallRule[], ifaceId: string): FirewallRule[] {
  if (ifaceId === FLOATING_TAB_KEY) {
    return rules.filter((r) => r.floating);
  }
  return rules.filter((r) => !r.floating && r.interfaces.includes(ifaceId));
}

// --- Sortable Row Component ---

interface RuleTableConfig {
  showProtocol: boolean;
  showSource: boolean;
  showDestination: boolean;
  showPort: boolean;
  showGateway: boolean;
  showSchedule: boolean;
  compactMode: boolean;
  showDescription: boolean;
}

interface SortableRowProps {
  rule: FirewallRule;
  onToggle: (rule: FirewallRule) => void;
  onEdit: (rule: FirewallRule) => void;
  onDelete: (rule: FirewallRule) => void;
  isMobile: boolean;
  isTablet: boolean;
  /** A move is being saved: ids are positions, so no other change may use them until the list is back. */
  isMoving: boolean;
  config: RuleTableConfig;
  interfaces?: InterfaceConfig[];
  onCopy: (rule: FirewallRule) => void;
}

function SortableRow({ rule, onToggle, onEdit, onDelete, isMobile, isTablet, isMoving, config, interfaces, onCopy }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: rule.id, disabled: isMobile || isMoving });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <TableRow ref={setNodeRef} style={style} {...attributes}>
      {/* Drag handle: hidden on mobile */}
      {!isMobile && (
        <TableCell sx={{ px: 0.5 }}>
          <IconButton size="small" {...listeners} aria-label="Drag to reorder">
            <DragIndicatorIcon fontSize="small" />
          </IconButton>
        </TableCell>
      )}
      <TableCell>
        {/* Status reads as icon + text, not colour alone; the switch toggles it. */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Switch
            checked={rule.enabled}
            onChange={() => onToggle(rule)}
            disabled={isMoving}
            size="small"
            aria-label={`Toggle rule ${rule.id}`}
          />
          {rule.enabled ? (
            <CheckCircleIcon fontSize="inherit" color="success" aria-hidden />
          ) : (
            <BlockIcon fontSize="inherit" color="disabled" aria-hidden />
          )}
          <Typography variant="body2" component="span" color={rule.enabled ? 'text.primary' : 'text.secondary'}>
            {rule.enabled ? 'Enabled' : 'Disabled'}
          </Typography>
        </Box>
      </TableCell>
      <TableCell>
        <Chip
          label={rule.action.toUpperCase()}
          color={actionColorMap[rule.action] ?? 'default'}
          size="small"
          variant="outlined"
        />
        {rule.log && (
          <Tooltip title="Matches are logged">
            <ReceiptLongIcon fontSize="inherit" sx={{ ml: 0.5, verticalAlign: 'middle' }} aria-label="Logged" />
          </Tooltip>
        )}
      </TableCell>
      {config.showProtocol && <TableCell>{rule.protocol.toUpperCase()}</TableCell>}
      {config.showSource && (
        <TableCell>
          <Typography variant="body2" sx={cellText} title={formatAddress(rule.source_type, rule.source_address, rule.source_invert, interfaces)}>
            {formatAddress(rule.source_type, rule.source_address, rule.source_invert, interfaces)}
          </Typography>
        </TableCell>
      )}
      {config.showDestination && (
        <TableCell>
          <Typography
            variant="body2"
            sx={cellText}
            title={formatAddress(rule.destination_type, rule.destination_address, rule.destination_invert, interfaces)}
          >
            {formatAddress(rule.destination_type, rule.destination_address, rule.destination_invert, interfaces)}
          </Typography>
        </TableCell>
      )}
      {/* Port: hidden on mobile, also gated by config */}
      {!isMobile && config.showPort && <TableCell>{rule.destination_port || '*'}</TableCell>}
      {/* Gateway: gated by config only */}
      {config.showGateway && <TableCell>{rule.gateway || '-'}</TableCell>}
      {/* Schedule: hidden on tablet and mobile, also gated by config */}
      {!isMobile && !isTablet && config.showSchedule && <TableCell>{rule.schedule || '-'}</TableCell>}
      {/* Description: hidden on mobile, also gated by config */}
      {!isMobile && config.showDescription && (
        <TableCell>
          <Typography variant="body2" sx={cellText} title={rule.description}>
            {rule.description || '-'}
          </Typography>
        </TableCell>
      )}
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <Tooltip title="Edit">
          <IconButton size="small" onClick={() => onEdit(rule)} disabled={isMoving} aria-label="Edit rule">
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Copy">
          <IconButton size="small" onClick={() => onCopy(rule)} disabled={isMoving} aria-label="Copy rule">
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton
            size="small"
            color="error"
            onClick={() => onDelete(rule)}
            disabled={isMoving}
            aria-label="Delete rule"
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}

// --- Panel Component ---

interface RuleTablePanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function RuleTablePanel({ panelId, layout }: RuleTablePanelProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'md'));
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [searchParams] = useSearchParams();
  const { setHasPendingChanges, handleEdit, handleCreate, handleCopy, setDeleteTarget } = useFirewallRuleContext();

  const definition = FIREWALL_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config: RuleTableConfig = {
    showProtocol: (resolved.showProtocol as boolean) ?? true,
    showSource: (resolved.showSource as boolean) ?? true,
    showDestination: (resolved.showDestination as boolean) ?? true,
    showPort: (resolved.showPort as boolean) ?? true,
    showGateway: (resolved.showGateway as boolean) ?? false,
    showSchedule: (resolved.showSchedule as boolean) ?? false,
    compactMode: (resolved.compactMode as boolean) ?? false,
    showDescription: (resolved.showDescription as boolean) ?? true,
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Same query (and key) as InterfaceTabsPanel, so this is a cache hit.
  const { data: interfacesData } = useQuery({
    queryKey: ['interfaces'],
    queryFn: fetchInterfaces,
  });
  // Active tab from the URL; without one (or with one this box lacks), InterfaceTabsPanel shows the
  // first interface as selected, so the table falls back to the same tab instead of staying empty.
  const activeTabKey = useMemo(
    () => resolveActiveInterfaceTab(searchParams.get(IFACE_PARAM), interfacesData),
    [searchParams, interfacesData],
  );

  const {
    data: rulesData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: firewallQueryKeys.rules,
    queryFn: fetchFirewallRules,
  });

  const allRules = useMemo(() => rulesData?.data ?? [], [rulesData]);

  // Filter rules for the active tab — if no tab is set yet, show empty
  const filteredRules = useMemo(() => {
    if (!activeTabKey) return [];
    return filterRulesByInterface(allRules, activeTabKey);
  }, [allRules, activeTabKey]);

  // --- Mutations ---

  const toggleMutation = useMutation({
    mutationFn: ({ rule, enabled }: { rule: FirewallRule; enabled: boolean }) =>
      updateFirewallRule(rule, { enabled }),
    onMutate: async ({ rule: { id }, enabled }) => {
      await queryClient.cancelQueries({ queryKey: firewallQueryKeys.rules });
      const previous = queryClient.getQueryData(firewallQueryKeys.rules);
      queryClient.setQueryData(firewallQueryKeys.rules, (old: typeof rulesData) => {
        if (!old) return old;
        return {
          ...old,
          data: old.data.map((r) => (r.id === id ? { ...r, enabled } : r)),
        };
      });
      setHasPendingChanges(true);
      return { previous };
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(firewallQueryKeys.rules, context.previous);
      }
      enqueueSnackbar(getErrorMessage(err, 'Failed to toggle firewall rule'), { variant: 'error' });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: ({ from, to }: { from: number; to: number }) => moveFirewallRule(from, to),
    onMutate: async ({ from, to }) => {
      await queryClient.cancelQueries({ queryKey: firewallQueryKeys.rules });
      const previous = queryClient.getQueryData(firewallQueryKeys.rules);
      queryClient.setQueryData(firewallQueryKeys.rules, (old: typeof rulesData) => {
        if (!old) return old;
        // What the API does: take the rule out of the full list, put it back at `to`, renumber.
        return { ...old, data: arrayMove(old.data, from, to).map((r, i) => ({ ...r, id: i, position: i })) };
      });
      setHasPendingChanges(true);
      return { previous };
    },
    onError: (err: unknown, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(firewallQueryKeys.rules, context.previous);
      }
      enqueueSnackbar(getErrorMessage(err, 'Failed to reorder firewall rules'), {
        variant: 'error',
      });
    },
    // Returned so the mutation stays pending, and the rows locked, until the real ids are loaded.
    onSettled: () => queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules }),
  });

  // --- Handlers ---

  const handleToggle = useCallback(
    (rule: FirewallRule) => {
      toggleMutation.mutate({ rule, enabled: !rule.enabled });
    },
    [toggleMutation],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      if (reorderMutation.isPending) return;
      // Row ids are positions in the full list, so rules of the other tabs keep their place around the move.
      reorderMutation.mutate({ from: Number(active.id), to: Number(over.id) });
    },
    [reorderMutation],
  );

  // --- Render States ---

  if (isLoading) {
    return (
      <Box sx={{ p: 1.5 }} data-panel-id={panelId}>
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} height={32} sx={{ width: '100%' }} />
        ))}
      </Box>
    );
  }

  if (isError) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }} data-panel-id={panelId}>
        <Typography color="error" sx={{ mb: 2 }}>
          Failed to load firewall rules:{' '}
          {error instanceof Error ? error.message : 'Unknown error'}
        </Typography>
        <Button variant="outlined" onClick={() => refetch()}>
          Retry
        </Button>
      </Box>
    );
  }

  if (filteredRules.length === 0) {
    const tabLabel =
      activeTabKey === FLOATING_TAB_KEY
        ? null
        : (interfacesData?.find((i) => i.id === activeTabKey)?.descr || activeTabKey || null);
    return (
      <Box
        data-panel-id={panelId}
        sx={{ py: 4, px: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 1 }}
      >
        <RuleIcon sx={{ fontSize: 40, color: 'text.secondary', opacity: 0.6 }} aria-hidden />
        <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
          {tabLabel ? `No rules on ${tabLabel}` : 'No floating rules'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {tabLabel
            ? 'This interface has no firewall rules yet. Add a rule to pass or block traffic on it.'
            : 'There are no floating rules yet. Add one to match traffic on several interfaces.'}
        </Typography>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={handleCreate} sx={{ mt: 1 }}>
          Add Rule
        </Button>
      </Box>
    );
  }

  return (
    <Box data-panel-id={panelId}>
      {/* No inner card or own scroller: the panel content scrolls, so the sticky header sticks to
          the panel top and content-fit can grow the panel to its rules. */}
      <TableContainer sx={{ overflow: 'visible' }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredRules.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <Table
              size={config.compactMode ? 'small' : 'medium'}
              stickyHeader
              sx={{ tableLayout: 'fixed', width: '100%' }}
            >
              <TableHead>
                <TableRow>
                  {/* Drag handle: hidden on mobile (no drag reorder on touch) */}
                  {!isMobile && <TableCell sx={{ width: COL.handle, px: 0.5 }} aria-label="Order" />}
                  <TableCell sx={{ width: COL.status }}>Status</TableCell>
                  <TableCell sx={{ width: COL.action }}>Action</TableCell>
                  {config.showProtocol && <TableCell sx={{ width: COL.protocol }}>Protocol</TableCell>}
                  {config.showSource && <TableCell>Source</TableCell>}
                  {config.showDestination && <TableCell>Destination</TableCell>}
                  {/* Port: hidden on mobile, also gated by config */}
                  {!isMobile && config.showPort && <TableCell sx={{ width: COL.port }}>Port</TableCell>}
                  {/* Gateway: gated by config only */}
                  {config.showGateway && <TableCell sx={{ width: COL.gateway }}>Gateway</TableCell>}
                  {/* Schedule: hidden on tablet and mobile, also gated by config */}
                  {!isMobile && !isTablet && config.showSchedule && (
                    <TableCell sx={{ width: COL.schedule }}>Schedule</TableCell>
                  )}
                  {/* Description: hidden on mobile, also gated by config */}
                  {!isMobile && config.showDescription && <TableCell>Description</TableCell>}
                  <TableCell align="right" sx={{ width: COL.actions }}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRules.map((rule) => (
                  <SortableRow
                    key={rule.id}
                    rule={rule}
                    onToggle={handleToggle}
                    onEdit={handleEdit}
                    onDelete={(r) => setDeleteTarget(r)}
                    isMobile={isMobile}
                    isTablet={isTablet}
                    isMoving={reorderMutation.isPending}
                    config={config}
                    interfaces={interfacesData}
                    onCopy={handleCopy}
                  />
                ))}
              </TableBody>
            </Table>
          </SortableContext>
        </DndContext>
      </TableContainer>
    </Box>
  );
}