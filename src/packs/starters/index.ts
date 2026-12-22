import { BOOTH_STARTER } from './booth';
import { BRIDGE_STARTER } from './bridge';
import { COCKPIT_STARTER } from './cockpit';
import { DOCK_STARTER } from './dock';
import { DOOR_STARTER } from './door';
import { HANGAR_STARTER } from './hangar';
import { HOMELAB_STARTER } from './homelab';
import { JUNIOR_STARTER } from './junior';
import { LEDGER_STARTER } from './ledger';
import { NIGHTSHIFT_STARTER } from './nightshift';
import { PAPER_STARTER } from './paper';
import { POCKET_STARTER } from './pocket';
import { REACTOR_STARTER } from './reactor';
import { SAGA_STARTER } from './saga';
import { SPECIALIST_STARTER } from './specialist';
import { TERMINAL_STARTER } from './terminal';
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
  TERMINAL_STARTER,
  DOCK_STARTER,
  PAPER_STARTER,
  NIGHTSHIFT_STARTER,
  BRIDGE_STARTER,
  REACTOR_STARTER,
  HANGAR_STARTER,
  SAGA_STARTER,
  DOOR_STARTER,
  BOOTH_STARTER,
];

/** The starter with this id; accepts any string (e.g. from a URL) and returns undefined when unknown. */
export function getStarter(id: string): StarterDefinition | undefined {
  return STARTERS.find((starter) => starter.id === id);
}
