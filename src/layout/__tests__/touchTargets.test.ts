import { describe, it, expect } from 'vitest';
import { createTheme } from '@mui/material/styles';
import { touchTargetsSx, TOUCH_TARGET_PX } from '../touchTargets';

describe('touchTargetsSx', () => {
  const theme = createTheme();

  it('applies 40px minimums only below md (desktop untouched)', () => {
    const sx = touchTargetsSx(theme);
    const keys = Object.keys(sx);
    expect(keys).toEqual([theme.breakpoints.down('md')]);
    expect(keys[0]).toContain('max-width');
    const rules = sx[theme.breakpoints.down('md')];
    expect(rules['& .MuiIconButton-root']).toEqual({ minWidth: TOUCH_TARGET_PX, minHeight: TOUCH_TARGET_PX });
    expect(rules['& .MuiButton-root']).toEqual({ minHeight: TOUCH_TARGET_PX });
    expect(TOUCH_TARGET_PX).toBeGreaterThanOrEqual(40);
  });
});
