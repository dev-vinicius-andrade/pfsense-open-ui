import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DeleteIcon from '@mui/icons-material/Delete';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  createAlias,
  deleteAlias,
  fetchAliases,
  firewallQueryKeys,
  updateAlias,
  type Alias,
  type AliasInput,
} from '@/api/modules/firewall';
import { AliasFormDialog } from './AliasFormDialog';
import { AliasImportDialog } from './AliasImportDialog';
import { errorMessage, useFirewallWrite } from './useFirewallWrite';

const aliasTypeColorMap: Record<string, 'default' | 'primary' | 'secondary' | 'info' | 'success' | 'warning'> = {
  host: 'primary',
  network: 'secondary',
  port: 'info',
  url: 'success',
  url_ports: 'warning',
  urltable: 'default',
  urltable_ports: 'default',
};

export function AliasesPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<Alias | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Alias | null>(null);

  const saveMutation = useFirewallWrite(
    firewallQueryKeys.aliases,
    (input: AliasInput) => (editing ? updateAlias(editing.id, input) : createAlias(input)),
    () => setFormOpen(false),
  );
  const deleteMutation = useFirewallWrite(
    firewallQueryKeys.aliases,
    (alias: Alias) => deleteAlias(alias.id),
    () => setDeleteTarget(null),
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: firewallQueryKeys.aliases,
    queryFn: fetchAliases,
  });

  const aliases = useMemo(() => data?.data ?? [], [data]);

  const filteredAliases = useMemo(() => {
    if (!searchTerm.trim()) return aliases;
    const lower = searchTerm.toLowerCase();
    return aliases.filter(
      (alias) =>
        alias.name.toLowerCase().includes(lower) ||
        alias.type.toLowerCase().includes(lower) ||
        alias.description.toLowerCase().includes(lower) ||
        alias.content.some((c) => c.toLowerCase().includes(lower)),
    );
  }, [aliases, searchTerm]);

  return (
    <Box>
      <PageHeader
        title="Firewall Aliases"
        actions={
          <>
            <Button startIcon={<RefreshIcon />} onClick={() => refetch()} disabled={isLoading}>
              Refresh
            </Button>
            <Button startIcon={<UploadFileIcon />} onClick={() => setImporting(true)} disabled={isLoading}>
              Import
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditing(null);
                saveMutation.reset();
                setFormOpen(true);
              }}
            >
              Add alias
            </Button>
          </>
        }
      />

      {deleteMutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to delete alias: {errorMessage(deleteMutation.error)}
        </Alert>
      )}

      {!isLoading && !isError && (
        <TextField
          fullWidth
          size="small"
          placeholder="Search aliases by name, type, content, or description..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
            },
          }}
          sx={{ mb: 2 }}
          aria-label="Search aliases"
        />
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
            Failed to load aliases:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </Typography>
          <Button variant="outlined" onClick={() => refetch()}>
            Retry
          </Button>
        </Paper>
      )}

      {!isLoading && !isError && filteredAliases.length === 0 && (
        <Paper>
          <EmptyState
            message={
              searchTerm
                ? 'No aliases match your search.'
                : 'No firewall aliases configured.'
            }
          />
        </Paper>
      )}

      {!isLoading && !isError && filteredAliases.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Content</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredAliases.map((alias) => (
                <AliasRow
                  key={alias.name}
                  alias={alias}
                  onEdit={() => {
                    setEditing(alias);
                    saveMutation.reset();
                    setFormOpen(true);
                  }}
                  onDelete={() => {
                    deleteMutation.reset();
                    setDeleteTarget(alias);
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {importing && <AliasImportDialog existing={aliases.map((a) => a.name)} onClose={() => setImporting(false)} />}

      <AliasFormDialog
        open={formOpen}
        alias={editing}
        saving={saveMutation.isPending}
        error={errorMessage(saveMutation.error)}
        onClose={() => setFormOpen(false)}
        onSubmit={(input) => saveMutation.mutate(input)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete alias"
        message={`Delete alias "${deleteTarget?.name}"? Rules that reference it will stop working.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}

function AliasRow({ alias, onEdit, onDelete }: { alias: Alias; onEdit: () => void; onDelete: () => void }) {
  return (
    <TableRow>
      <TableCell>
        <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
          {alias.name}
        </Typography>
      </TableCell>
      <TableCell>
        <Chip
          label={alias.type}
          size="small"
          color={aliasTypeColorMap[alias.type] ?? 'default'}
          variant="outlined"
        />
      </TableCell>
      <TableCell>
        <Typography
          variant="body2"
          noWrap
          sx={{ maxWidth: 300 }}
          title={alias.content.join(', ')}
        >
          {alias.content.length > 0 ? alias.content.join(', ') : '-'}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography
          variant="body2"
          noWrap
          sx={{ maxWidth: 200 }}
          title={alias.description}
        >
          {alias.description || '-'}
        </Typography>
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <Tooltip title="Edit">
          <IconButton size="small" aria-label={`Edit alias ${alias.name}`} onClick={onEdit}>
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton size="small" aria-label={`Delete alias ${alias.name}`} onClick={onDelete}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}