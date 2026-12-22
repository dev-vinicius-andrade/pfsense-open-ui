import { Box, List, ListItemButton, ListItemText, Popover, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import type { HealthSummary } from './evaluateHealth';

interface Props {
  anchor: HTMLElement | null;
  onClose: () => void;
  health: HealthSummary;
}

export function HealthIssuesPopover({ anchor, onClose, health }: Props) {
  const navigate = useNavigate();
  return (
    <Popover
      open={Boolean(anchor)}
      anchorEl={anchor}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
    >
      <Box sx={{ minWidth: 280, maxWidth: 360, py: 1 }}>
        <Typography variant="overline" sx={{ px: 2 }}>Health</Typography>
        {health.issues.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1 }}>
            {health.gateways.up}/{health.gateways.total} gateways up, {health.services.running}/{health.services.total} services running.
          </Typography>
        ) : (
          <List dense disablePadding>
            {health.issues.map((i) => (
              <ListItemButton key={i.id} onClick={() => { onClose(); navigate(i.to); }}>
                <ListItemText
                  primary={i.title}
                  secondary={i.detail}
                  slotProps={{ primary: { sx: { color: i.level === 'critical' ? 'error.main' : 'warning.main', fontWeight: 600 } } }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </Box>
    </Popover>
  );
}
