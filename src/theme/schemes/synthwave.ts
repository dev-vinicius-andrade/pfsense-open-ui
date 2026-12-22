import type { ColorSchemeDefinition } from './types';

// Synthwave: neon magenta and cyan on deep indigo. Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const synthwave: ColorSchemeDefinition = {
  name: 'synthwave',
  dark: {
    mode: 'dark',
    primary: {
      main: '#ff4fd8',
      light: '#ff85e4',
      dark: '#d92fb5',
      contrastText: '#1a0626',
    },
    secondary: {
      main: '#36e2ff',
      light: '#7aecff',
      dark: '#14b8d6',
      contrastText: '#06141a',
    },
    error: {
      main: '#ff5c7a',
      light: '#ff8aa0',
      dark: '#d93d5b',
      contrastText: '#1a0508',
    },
    warning: {
      main: '#ffd166',
      light: '#ffdf8f',
      dark: '#e0b040',
      contrastText: '#1f1600',
    },
    info: {
      main: '#36e2ff',
      light: '#7aecff',
      dark: '#14b8d6',
      contrastText: '#06141a',
    },
    success: {
      main: '#5cf2a6',
      light: '#8af6c0',
      dark: '#33cc80',
      contrastText: '#04140c',
    },
    background: {
      default: '#120a24',
      paper: '#1d1038',
    },
    text: {
      primary: '#f3e9ff',
      secondary: '#b9a6d9',
    },
    divider: '#3a2766',
  },
};
