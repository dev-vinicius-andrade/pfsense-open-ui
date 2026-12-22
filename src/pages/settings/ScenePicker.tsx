import { useId, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

export interface ScenePickerOption {
  value: string;
  label: string;
  /** Said by screen readers after the name, and shown under the grid for the chosen tile. */
  hint: string;
  preview: ReactNode;
}

interface ScenePickerProps {
  /** Accessible name of the group. */
  label: string;
  value: string;
  options: ScenePickerOption[];
  onChange: (value: string) => void;
}

export const TILE_WIDTH = 144;

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  m: 0,
  p: 0,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

/** A wrapping grid of picture tiles, one of which is chosen. Real radio buttons: Tab to the group, arrow keys within it. */
export function ScenePicker({ label, value, options, onChange }: ScenePickerProps) {
  const name = useId();
  const chosen = options.find((option) => option.value === value);

  return (
    <Box>
      <Box
        role="radiogroup"
        aria-label={label}
        sx={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, ${TILE_WIDTH}px)`, gap: 1.5, position: 'relative' }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Box key={option.value} component="label" title={option.hint} sx={{ position: 'relative', cursor: 'pointer', display: 'block' }}>
              <Box
                component="input"
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                aria-label={option.label}
                aria-describedby={`${name}-${option.value}`}
                sx={{ ...HIDDEN, '&:focus-visible + span': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }}
              />
              <Box
                component="span"
                sx={{
                  display: 'block',
                  position: 'relative',
                  borderRadius: 1,
                  overflow: 'hidden',
                  boxShadow: (theme) => `0 0 0 ${selected ? 2 : 1}px ${selected ? theme.palette.primary.main : theme.palette.divider}`,
                }}
              >
                {option.preview}
                {selected && (
                  <CheckCircleIcon
                    color="primary"
                    sx={{ position: 'absolute', top: 6, right: 6, fontSize: 20, bgcolor: 'background.paper', borderRadius: '50%' }}
                  />
                )}
              </Box>
              <Typography
                component="span"
                variant="body2"
                noWrap
                sx={{ display: 'block', mt: 0.75, fontWeight: selected ? 600 : 400 }}
              >
                {option.label}
              </Typography>
              <Box component="span" id={`${name}-${option.value}`} sx={HIDDEN}>
                {option.hint}
              </Box>
            </Box>
          );
        })}
      </Box>
      {chosen && (
        <Typography variant="body2" color="text.secondary" aria-hidden="true" sx={{ mt: 1.5 }}>
          {chosen.hint}
        </Typography>
      )}
    </Box>
  );
}
