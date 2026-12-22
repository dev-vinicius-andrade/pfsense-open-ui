import { Box, Chip, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorIcon from '@mui/icons-material/Error';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchSystemStatus } from '@/api/modules/status';
import { useSystemHealth } from '@/health/useSystemHealth';
import { healthColor } from '@/health/healthStyle';
import { bodySx, captionSx } from './typeScale';

export interface HealthSectionConfig {
  showCounts: boolean;
  showIssues: boolean;
}

const mono = { ...captionSx, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', color: 'text.secondary' } as const;

function Count({ label, value }: { label: string; value: string }) {
  return (
    <Typography component="span" sx={mono}>
      {label} <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>{value}</Box>
    </Typography>
  );
}

/** One-line verdict: is the box healthy, and if not, exactly what needs attention. */
export function HealthSection({ config }: { config: HealthSectionConfig }) {
  const health = useSystemHealth();
  const navigate = useNavigate();
  const system = useQuery({ queryKey: ['system-status'], queryFn: fetchSystemStatus }).data;
  const color = healthColor(health.level);
  const Icon = health.level === 'ok' ? CheckCircleIcon : health.level === 'critical' ? ErrorIcon : health.level === 'warning' ? WarningAmberIcon : HourglassEmptyIcon;
  const headline =
    health.level === 'ok' ? 'All healthy'
    : health.level === 'unknown' ? 'Checking…'
    : `${health.issues.length} ${health.issues.length === 1 ? 'thing needs' : 'things need'} attention`;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minWidth: 0 }}>
      <Icon color={color === 'default' ? 'disabled' : color} fontSize="small" />
      <Typography sx={{ ...bodySx, fontWeight: 700 }}>{headline}</Typography>
      {config.showIssues &&
        health.issues.map((i) => (
          <Chip
            key={i.id}
            size="small"
            clickable
            color={i.level === 'critical' ? 'error' : 'warning'}
            variant="outlined"
            label={i.title}
            sx={{ '& .MuiChip-label': captionSx }}
            onClick={() => navigate(i.to)}
          />
        ))}
      {config.showCounts && (
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', ml: 'auto' }}>
          <Count label="gateways" value={`${health.gateways.up}/${health.gateways.total}`} />
          <Count label="services" value={`${health.services.running}/${health.services.total}`} />
          {system && <Count label="mem" value={`${Math.round(system.memory_usage)}%`} />}
          {system && <Count label="disk" value={`${Math.round(system.disk_usage)}%`} />}
        </Box>
      )}
    </Box>
  );
}
