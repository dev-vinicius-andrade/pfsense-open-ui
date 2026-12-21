import { useConfigStore } from '@/stores/configStore';
import { PRESETS } from '@/theme/presets';

/**
 * Returns the current sidebar widths based on the active layout preset.
 * Useful for AppShell to calculate content area margins.
 */
export function getSidebarWidths(): { expanded: number; collapsed: number } {
  const layoutConfig = useConfigStore.getState().config.layout;
  const presetName = layoutConfig.preset ?? 'enterprise';
  const base = PRESETS[presetName] ?? PRESETS.enterprise;

  if (presetName === 'custom') {
    const merged = {
      ...base,
      ...(layoutConfig.sidebarWidth != null ? { sidebarWidth: layoutConfig.sidebarWidth } : {}),
    };
    return { expanded: merged.sidebarWidth, collapsed: merged.sidebarCollapsedWidth };
  }

  return { expanded: base.sidebarWidth, collapsed: base.sidebarCollapsedWidth };
}
