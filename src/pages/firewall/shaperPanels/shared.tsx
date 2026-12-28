import { Chip, IconButton, Tooltip } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';

export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <Tooltip title="Edit">
        <IconButton size="small" aria-label={`Edit ${name}`} onClick={onEdit}><EditIcon fontSize="small" /></IconButton>
      </Tooltip>
      <Tooltip title="Delete">
        <IconButton size="small" aria-label={`Delete ${name}`} onClick={onDelete}><DeleteIcon fontSize="small" /></IconButton>
      </Tooltip>
    </>
  );
}

export function Enabled({ on }: { on: boolean }) {
  return <Chip size="small" variant="outlined" color={on ? 'success' : 'default'} label={on ? 'Enabled' : 'Disabled'} />;
}
