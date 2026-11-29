import type React from 'react';
import * as MuiIcons from '@mui/icons-material';

/**
 * All icons used in the application, imported via a single barrel import
 * to avoid individual ESM chunks that can be blocked by ad blockers.
 */
const ICON_MAP: Record<string, React.ElementType> = {
  Dashboard: MuiIcons.Dashboard,
  Security: MuiIcons.Security,
  SwapHoriz: MuiIcons.SwapHoriz,
  SettingsEthernet: MuiIcons.SettingsEthernet,
  VpnKey: MuiIcons.VpnKey,
  Dns: MuiIcons.Dns,
  Settings: MuiIcons.Settings,
  MonitorHeart: MuiIcons.MonitorHeart,
  Analytics: MuiIcons.Analytics,
  Storage: MuiIcons.Storage,
  Router: MuiIcons.Router,
  DevicesOther: MuiIcons.DevicesOther,
  Wifi: MuiIcons.Wifi,
  Lan: MuiIcons.Lan,
  AccountTree: MuiIcons.AccountTree,
  ListAlt: MuiIcons.ListAlt,
  Terminal: MuiIcons.Terminal,
  Update: MuiIcons.Update,
  People: MuiIcons.People,
  Lock: MuiIcons.Lock,
  Description: MuiIcons.Description,
  Label: MuiIcons.Label,
  Schedule: MuiIcons.Schedule,
  CallMade: MuiIcons.CallMade,
  CallReceived: MuiIcons.CallReceived,
  SwapCalls: MuiIcons.SwapCalls,
  Hub: MuiIcons.Hub,
  VpnLock: MuiIcons.VpnLock,
  Shield: MuiIcons.Shield,
  Assignment: MuiIcons.Assignment,
  EditAttributes: MuiIcons.EditAttributes,
  AccessTime: MuiIcons.AccessTime,
  Timer: MuiIcons.Timer,
  VerifiedUser: MuiIcons.VerifiedUser,
  SystemUpdate: MuiIcons.SystemUpdate,
  BugReport: MuiIcons.BugReport,
  Code: MuiIcons.Code,
  Tune: MuiIcons.Tune,
  Inventory: MuiIcons.Inventory,
  Build: MuiIcons.Build,
  ShowChart: MuiIcons.ShowChart,
  Receipt: MuiIcons.Receipt,
  TableChart: MuiIcons.TableChart,
  CellTower: MuiIcons.CellTower,
  Palette: MuiIcons.Palette,
};

export const ICON_REGISTRY: Record<string, React.ElementType> = ICON_MAP;

export function getIcon(
  name: string | undefined,
  fallback: React.ElementType,
): React.ElementType {
  if (!name) return fallback;
  return ICON_MAP[name] ?? fallback;
}