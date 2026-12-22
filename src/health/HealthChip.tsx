import { Chip } from '@mui/material';
import { useState } from 'react';
import { HealthIssuesPopover } from './HealthIssuesPopover';
import { healthColor, healthLabel } from './healthStyle';
import { useSystemHealth } from './useSystemHealth';

/** Header status chip: driven by live gateway/service/resource checks, click for the reasons. */
export function HealthChip() {
  const health = useSystemHealth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Chip
        label={healthLabel(health)}
        size="small"
        color={healthColor(health.level)}
        variant="outlined"
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-label={`System health: ${healthLabel(health)}`}
      />
      <HealthIssuesPopover anchor={anchor} onClose={() => setAnchor(null)} health={health} />
    </>
  );
}
