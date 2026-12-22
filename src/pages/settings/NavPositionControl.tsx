import { useId } from 'react';
import { Box, Button, Divider, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { DEFAULT_NAV_POSITION, type NavPosition } from '@/components/layout/navModel';

const NAV_POSITIONS: { value: NavPosition; label: string; description: string }[] = [
  { value: 'left', label: 'Left', description: 'Side rail on the left edge (default)' },
  { value: 'right', label: 'Right', description: 'The same side rail, on the right edge' },
  { value: 'top', label: 'Top', description: 'A bar under the header; scrolls sideways when it runs out of room' },
  { value: 'bottom', label: 'Bottom', description: 'A floating dock of icons at the bottom; labels show on hover' },
];

function isNavPosition(value: unknown): value is NavPosition {
  return NAV_POSITIONS.some((option) => option.value === value);
}

/** Picks where the main navigation sits on desktop (`layout.navPosition`). */
export function NavPositionControl() {
  const navPosition = useConfigStore((s) => s.config.layout.navPosition);
  const adminNavPosition = useConfigStore((s) => s.baseConfig?.layout.navPosition);
  const updateLayout = useConfigStore((s) => s.updateLayout);
  const labelId = useId();

  const current: NavPosition = navPosition ?? adminNavPosition ?? DEFAULT_NAV_POSITION;
  const isDefault = navPosition === adminNavPosition;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (isNavPosition(event.target.value)) updateLayout({ navPosition: event.target.value });
  };

  return (
    <Box>
      <Divider sx={{ my: 3 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, maxWidth: 520 }}>
        <Typography variant="h6" id={labelId}>Navigation position</Typography>
        <Button size="small" onClick={() => updateLayout({ navPosition: adminNavPosition })} disabled={isDefault}>
          Reset to default
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Desktop only: on small screens the menu always opens from the header button.
      </Typography>
      <RadioGroup aria-labelledby={labelId} value={current} onChange={handleChange}>
        {NAV_POSITIONS.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio />}
            label={
              <Box>
                <Typography variant="subtitle2">{option.label}</Typography>
                <Typography variant="caption" color="text.secondary">{option.description}</Typography>
              </Box>
            }
            sx={{ alignItems: 'flex-start', mb: 1 }}
          />
        ))}
      </RadioGroup>
    </Box>
  );
}
