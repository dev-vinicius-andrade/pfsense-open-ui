import { describe, it, expect } from 'vitest';
import { tabContainerConfigSchema, createDefaultTabContainerConfig } from '../tabContainerConfig';

describe('tabContainerConfig', () => {
  describe('createDefaultTabContainerConfig', () => {
    it('returns default orientation as left', () => {
      const config = createDefaultTabContainerConfig();
      expect(config.orientation).toBe('left');
    });

    it('returns empty tabs array', () => {
      const config = createDefaultTabContainerConfig();
      expect(config.tabs).toEqual([]);
    });
  });

  describe('tabContainerConfigSchema', () => {
    it('accepts valid config with all orientations', () => {
      for (const orientation of ['top', 'bottom', 'left', 'right'] as const) {
        const result = tabContainerConfigSchema.safeParse({
          orientation,
          tabs: [{ id: 'tab-1', label: 'Test', panelRef: 'dashboard:system-stats' }],
        });
        expect(result.success).toBe(true);
      }
    });

    it('rejects invalid orientation', () => {
      const result = tabContainerConfigSchema.safeParse({
        orientation: 'diagonal',
        tabs: [],
      });
      expect(result.success).toBe(false);
    });

    it('accepts empty tabs array', () => {
      const result = tabContainerConfigSchema.safeParse({
        orientation: 'left',
        tabs: [],
      });
      expect(result.success).toBe(true);
    });

    it('rejects tab with missing fields', () => {
      const result = tabContainerConfigSchema.safeParse({
        orientation: 'left',
        tabs: [{ id: 'tab-1', label: 'Test' }],
      });
      expect(result.success).toBe(false);
    });

    it('accepts multiple tabs', () => {
      const result = tabContainerConfigSchema.safeParse({
        orientation: 'top',
        tabs: [
          { id: 'tab-1', label: 'First', panelRef: 'dashboard:system-stats' },
          { id: 'tab-2', label: 'Second', panelRef: 'firewall:rules' },
          { id: 'tab-3', label: 'Third', panelRef: 'services:dhcp' },
        ],
      });
      expect(result.success).toBe(true);
    });
  });
});