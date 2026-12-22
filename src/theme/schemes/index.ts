import type { ColorSchemeDefinition } from './types';
import { defaultTeal } from './default-teal';
import { dracula } from './dracula';
import { catppuccinMocha } from './catppuccin-mocha';
import { catppuccinLatte } from './catppuccin-latte';
import { tokyoNight } from './tokyo-night';
import { nord } from './nord';
import { gruvboxDark } from './gruvbox-dark';
import { solarizedDark } from './solarized-dark';
import { oneDarkPro } from './one-dark-pro';
import { githubDark } from './github-dark';
import { phosphor } from './phosphor';
import { paper } from './paper';
import { synthwave } from './synthwave';
import { amber } from './amber';
import { bridge } from './bridge';
import { reactor } from './reactor';
import { hangar } from './hangar';
import { saga } from './saga';
import { door } from './door';
import { booth } from './booth';

export const colorSchemes: Record<string, ColorSchemeDefinition> = {
  'default-teal': defaultTeal,
  'dracula': dracula,
  'catppuccin-mocha': catppuccinMocha,
  'catppuccin-latte': catppuccinLatte,
  'tokyo-night': tokyoNight,
  'nord': nord,
  'gruvbox-dark': gruvboxDark,
  'solarized-dark': solarizedDark,
  'one-dark-pro': oneDarkPro,
  'github-dark': githubDark,
  'phosphor': phosphor,
  'paper': paper,
  'synthwave': synthwave,
  'amber': amber,
  'bridge': bridge,
  'reactor': reactor,
  'hangar': hangar,
  'saga': saga,
  'door': door,
  'booth': booth,
};

export type { ColorSchemeDefinition };