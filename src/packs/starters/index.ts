import { COCKPIT_STARTER } from './cockpit';
import { HOMELAB_STARTER } from './homelab';
import { JUNIOR_STARTER } from './junior';
import { LEDGER_STARTER } from './ledger';
import { POCKET_STARTER } from './pocket';
import { SPECIALIST_STARTER } from './specialist';
import type { StarterDefinition } from './types';
import { WALL_STARTER } from './wall';

export type { StarterDefinition, StarterPack, StarterPersona, PackPreferences, PackView } from './types';

/** Built-in starter setups, in gallery order. */
export const STARTERS: StarterDefinition[] = [
  SPECIALIST_STARTER,
  HOMELAB_STARTER,
  JUNIOR_STARTER,
  WALL_STARTER,
  COCKPIT_STARTER,
  LEDGER_STARTER,
  POCKET_STARTER,
];

/** The starter with this id; accepts any string (e.g. from a URL) and returns undefined when unknown. */
export function getStarter(id: string): StarterDefinition | undefined {
  return STARTERS.find((starter) => starter.id === id);
}
