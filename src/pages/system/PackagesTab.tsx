import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Paper,
  Skeleton,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { EmptyState } from '@/components/shared/EmptyState';
import { fetchAvailablePackages, fetchPackages, isRestApiPackage, systemQueryKeys } from '@/api/modules/system';
import { PackageActionDialog } from './PackageActionDialog';
import type { PackageAction } from './PackageActionDialog';

interface PackagesTabProps {
  config?: Record<string, unknown>;
}

type View = 'installed' | 'available';

/** One line of either list. */
interface PackageRow {
  name: string;
  descr: string;
  version: string;
  deps?: string[];
}

// The real endpoints query the package repo and take 4-13 s on a small box.
const SLOW_LIST = { staleTime: 10 * 60_000, refetchOnWindowFocus: false };

const PROTECTED_REASON = 'This UI works through the REST API package, so it cannot be removed here';

export function PackagesTab({ config }: PackagesTabProps) {
  const showVersion = (config?.showVersion as boolean) ?? true;
  const showDescription = (config?.showDescription as boolean) ?? true;
  const [view, setView] = useState<View>('installed');
  const [action, setAction] = useState<PackageAction | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const installedQuery = useQuery({ queryKey: systemQueryKeys.packages, queryFn: fetchPackages, ...SLOW_LIST });
  const availableQuery = useQuery({
    queryKey: systemQueryKeys.availablePackages,
    queryFn: fetchAvailablePackages,
    enabled: view === 'available',
    ...SLOW_LIST,
  });

  const query = view === 'installed' ? installedQuery : availableQuery;
  const rows: PackageRow[] =
    view === 'installed'
      ? (installedQuery.data?.data ?? []).map((p) => ({ ...p, version: p.installed_version }))
      : (availableQuery.data?.data ?? []).filter((p) => !p.installed);

  const ask = (kind: PackageAction['kind'], { name, version, deps }: PackageRow) => {
    setDone(null);
    setAction({ kind, name, version, deps });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Tabs value={view} onChange={(_e, v: View) => setView(v)}>
          <Tab label="Installed" value="installed" />
          <Tab label="Available" value="available" />
        </Tabs>
        <Button startIcon={<RefreshIcon />} onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? 'Loading...' : 'Refresh'}
        </Button>
      </Box>

      {done && <Alert severity="success" onClose={() => setDone(null)} sx={{ mb: 2 }}>{done}</Alert>}

      {query.isLoading && (
        <Paper sx={{ p: 2 }}>
          {[...Array(5)].map((_, i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
        </Paper>
      )}

      {query.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load {view} packages. Please try again.
        </Alert>
      )}

      {query.isSuccess && rows.length === 0 && (
        <Paper>
          <EmptyState message={view === 'installed' ? 'No packages installed.' : 'No packages available to install.'} />
        </Paper>
      )}

      {query.isSuccess && rows.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                {showVersion && <TableCell>Version</TableCell>}
                {showDescription && <TableCell>Description</TableCell>}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((pkg) => (
                <TableRow key={pkg.name}>
                  <TableCell>{pkg.name}</TableCell>
                  {showVersion && <TableCell>{pkg.version}</TableCell>}
                  {showDescription && (
                    <TableCell>
                      <Typography variant="body2" noWrap sx={{ maxWidth: 300 }} title={pkg.descr}>
                        {pkg.descr || '-'}
                      </Typography>
                    </TableCell>
                  )}
                  <TableCell align="right">
                    {view === 'available' ? (
                      <Button size="small" onClick={() => ask('install', pkg)}>Install</Button>
                    ) : isRestApiPackage(pkg.name) ? (
                      <Tooltip title={PROTECTED_REASON} describeChild>
                        <span>
                          <Button size="small" color="error" disabled>Remove</Button>
                        </span>
                      </Tooltip>
                    ) : (
                      <Button size="small" color="error" onClick={() => ask('remove', pkg)}>Remove</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {action && <PackageActionDialog action={action} onClose={() => setAction(null)} onDone={setDone} />}
    </Box>
  );
}
