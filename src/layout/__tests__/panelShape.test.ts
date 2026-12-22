import { describe, expect, it } from 'vitest';
import { panelShapeSchema } from '@/config/schema';
import { PANEL_SHAPE_OPTIONS, panelShapeStyle } from '../panelShape';

describe('panelShapeStyle', () => {
  it('offers every shape the schema accepts, each once', () => {
    const values = PANEL_SHAPE_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
    expect([...values].sort()).toEqual([...panelShapeSchema.options].sort());
  });

  it('keeps the plain rectangle for rounded and for no value', () => {
    expect(panelShapeStyle(undefined)).toEqual({ clipped: false, headerInset: 0, topInset: 0, rightInset: 0 });
    expect(panelShapeStyle('rounded')).toEqual({ clipped: false, headerInset: 0, topInset: 0, rightInset: 0 });
  });

  it('clips the cut shapes and squares their corners', () => {
    for (const shape of ['chamfer', 'hex', 'tab', 'slant', 'arrow', 'canopy', 'steps'] as const) {
      const style = panelShapeStyle(shape);
      expect(style.clipped, shape).toBe(true);
      expect(style.clipPath, shape).toMatch(/^polygon\(/);
      expect(style.borderRadius, shape).toBe('0');
    }
  });

  it('masks the shapes with round bites and keeps their glow edge', () => {
    for (const shape of ['ticket', 'scoop'] as const) {
      const style = panelShapeStyle(shape);
      expect(style.clipped, shape).toBe(true);
      expect(style.maskImage, shape).toContain('radial-gradient');
    }
  });

  it('pads content clear of edges that are cut away', () => {
    expect(panelShapeStyle('canopy').topInset).toBeGreaterThan(0);
    expect(panelShapeStyle('arrow').rightInset).toBeGreaterThan(0);
  });

  it('scales sizes with the unit', () => {
    expect(panelShapeStyle('tab', 0.5).clipPath).toContain('15px');
  });

  it('uses uneven corner radii, not a clip, for elbow and leaf', () => {
    for (const shape of ['elbow', 'leaf'] as const) {
      const style = panelShapeStyle(shape);
      expect(style.clipped, shape).toBe(false);
      expect(style.clipPath, shape).toBeUndefined();
      expect(style.borderRadius, shape).toContain(' ');
    }
  });
});
