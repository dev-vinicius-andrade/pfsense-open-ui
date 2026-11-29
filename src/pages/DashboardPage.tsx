import { useEffect } from 'react';
import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import type { PageLayout, PanelLayout } from '@/layout/types';
import { DASHBOARD_PANELS } from './dashboard/panels';

// Side-effect import: registers dashboard panels on module load
import './dashboard/panels';

const OLD_STORAGE_KEY = 'pfsense-dashboard-layout';
const NEW_STORAGE_KEY = 'pfsense-layout-dashboard';

interface OldStoredEntry {
  id: string;
  order: number;
  visible: boolean;
}

/**
 * One-time migration from the legacy sessionStorage-based widget layout
 * to the new localStorage-based PageLayout format used by LayoutBuilder.
 */
function migrateDashboardLayout(): void {
  try {
    const oldRaw = sessionStorage.getItem(OLD_STORAGE_KEY);
    if (!oldRaw) return;

    const newExists = localStorage.getItem(NEW_STORAGE_KEY) !== null;
    if (newExists) {
      // New layout already exists; just clean up the old key
      sessionStorage.removeItem(OLD_STORAGE_KEY);
      return;
    }

    const entries: OldStoredEntry[] = JSON.parse(oldRaw);
    if (!Array.isArray(entries)) {
      sessionStorage.removeItem(OLD_STORAGE_KEY);
      return;
    }

    // Build a map of old widget id → visibility/order
    const oldMap = new Map<string, OldStoredEntry>();
    for (const entry of entries) {
      if (typeof entry.id === 'string') {
        oldMap.set(entry.id, entry);
      }
    }

    // Map old widget IDs to new panel IDs (they match in this case)
    // and build the new PageLayout preserving visibility and relative order
    const sortedEntries = [...entries].sort((a, b) => a.order - b.order);

    const panels: PanelLayout[] = [];
    let yOffset = 0;
    const ROW_HEIGHT = 320;
    const ROW_GAP = 16;

    for (const entry of sortedEntries) {
      const panelDef = DASHBOARD_PANELS.find((p) => p.id === entry.id);
      if (!panelDef) continue;

      panels.push({
        id: entry.id,
        x: 0,
        y: yOffset,
        width: panelDef.defaultLayout.width,
        height: panelDef.defaultLayout.height,
        visible: entry.visible,
      });

      yOffset += ROW_HEIGHT + ROW_GAP;
    }

    // Only write if we mapped at least one panel
    if (panels.length > 0) {
      const newLayout: PageLayout = {
        pageId: 'dashboard',
        version: 2,
        canvasWidth: 1200,
        canvasHeight: yOffset,
        snapGridSize: 16,
        panels,
        updatedAt: Date.now(),
      };

      localStorage.setItem(NEW_STORAGE_KEY, JSON.stringify(newLayout));
    }

    sessionStorage.removeItem(OLD_STORAGE_KEY);
  } catch {
    // Migration is best-effort; failures are non-fatal
  }
}

export function DashboardPage() {
  useEffect(() => {
    migrateDashboardLayout();
  }, []);

  return (
    <Box>
      <PageHeader title="Dashboard" />
      <LayoutBuilder pageId="dashboard" />
    </Box>
  );
}