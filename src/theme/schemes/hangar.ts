import type { ColorSchemeDefinition } from './types';

// Hangar: graphite and safety orange on light concrete, like a launch-site ground crew board (light only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const hangar: ColorSchemeDefinition = {
  name: 'hangar',
  light: {
    mode: 'light',
    primary: {
      main: '#c74a00',
      light: '#e07030',
      dark: '#9c3900',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#2f3a45',
      light: '#56626e',
      dark: '#1e262e',
      contrastText: '#ffffff',
    },
    error: {
      main: '#b3261e',
      light: '#cc4b43',
      dark: '#8c1c16',
      contrastText: '#ffffff',
    },
    warning: {
      main: '#8a5a00',
      light: '#a87420',
      dark: '#6b4500',
      contrastText: '#ffffff',
    },
    info: {
      main: '#1f5f8b',
      light: '#4a82ab',
      dark: '#14425f',
      contrastText: '#ffffff',
    },
    success: {
      main: '#2f6b3a',
      light: '#52905c',
      dark: '#204d29',
      contrastText: '#ffffff',
    },
    background: {
      default: '#eceae4',
      paper: '#fbfaf6',
    },
    text: {
      primary: '#1b1f24',
      secondary: '#4a525b',
    },
    divider: '#cfcbc0',
  },
};
