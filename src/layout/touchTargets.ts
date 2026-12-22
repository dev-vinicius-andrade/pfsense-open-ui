import type { Theme } from '@mui/material/styles';

/** Smallest touch target (CSS px) for an interactive control at touch widths. */
export const TOUCH_TARGET_PX = 40;

/**
 * sx fragment for a container: below md every icon button inside it becomes at least a
 * 40px square and every text button at least 40px tall. Desktop sizes are untouched.
 */
export function touchTargetsSx(theme: Theme) {
  return {
    [theme.breakpoints.down('md')]: {
      '& .MuiIconButton-root': { minWidth: TOUCH_TARGET_PX, minHeight: TOUCH_TARGET_PX },
      '& .MuiButton-root': { minHeight: TOUCH_TARGET_PX },
    },
  };
}
