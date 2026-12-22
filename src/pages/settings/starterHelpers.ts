import { applyPack } from '@/packs/packImport';
import { customPagePath } from '@/pages/custom/customPageRoutes';
import type { StarterDefinition } from '@/packs/starters/types';

/** localStorage key for the first-login starter prompt: 'dismissed' or the applied starter id. */
export const STARTER_PROMPT_KEY = 'pfsense-starter-prompt-v1';
export const STARTER_PROMPT_DISMISSED = 'dismissed';

export type StarterApplyMode = 'merge' | 'replace';

export interface StarterApplySummary {
  layouts: number;
  customPages: number;
  views: number;
  preferencesApplied: string[];
}

export function readStarterDecision(): string | null {
  try {
    return localStorage.getItem(STARTER_PROMPT_KEY);
  } catch {
    return null;
  }
}

export function saveStarterDecision(value: string): void {
  try {
    localStorage.setItem(STARTER_PROMPT_KEY, value);
  } catch {
    // Storage full or blocked: the prompt may show again, nothing else breaks.
  }
}

const LAYOUT_KEY_PREFIX = 'pfsense-layout-';

function hasSavedLayouts(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if (localStorage.key(i)?.startsWith(LAYOUT_KEY_PREFIX)) return true;
    }
  } catch {
    // Storage blocked: treat as not fresh so the prompt never nags.
    return true;
  }
  return false;
}

/** True for a user who never answered the first-login prompt and has no saved layouts at all. */
export function isStarterPromptEligible(): boolean {
  return readStarterDecision() === null && !hasSavedLayouts();
}

/** Applies a starter's pack and records it as the prompt decision so the first-login prompt stays away. */
export function applyStarter(def: StarterDefinition, mode: StarterApplyMode): StarterApplySummary {
  const summary = applyPack(def.pack, mode);
  saveStarterDecision(def.id);
  return summary;
}

export function countViews(def: StarterDefinition): number {
  return Object.values(def.pack.views ?? {}).reduce((total, views) => total + views.length, 0);
}

export function countPages(def: StarterDefinition): number {
  return Object.keys(def.pack.layouts).length;
}

/** Short label for the starter's density settings, or undefined when it sets none. */
export function densityLabel(def: StarterDefinition): string | undefined {
  const layout = def.pack.preferences?.layout;
  if (!layout) return undefined;
  const parts = [layout.density, layout.preset].filter((p): p is NonNullable<typeof p> => Boolean(p));
  if (parts.length === 0) return undefined;
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' · ');
}

export function starterCustomPages(def: StarterDefinition): Array<{ id: string; title: string; path: string }> {
  return (def.pack.customPages ?? []).map((page) => ({
    id: page.id,
    title: page.title,
    path: customPagePath(page),
  }));
}

export function formatApplySummary(name: string, summary: StarterApplySummary): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const prefs = summary.preferencesApplied;
  const prefText = prefs.length > 0 ? `${plural(prefs.length, 'preference')} (${prefs.join(', ')})` : '0 preferences';
  return `Applied ${name}: ${plural(summary.layouts, 'layout')}, ${plural(summary.customPages, 'page')}, ${plural(summary.views, 'view')}, ${prefText}.`;
}
