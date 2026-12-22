import type { ColorSchemeDefinition } from './types';

// Phosphor terminal: green on near-black. Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const phosphor: ColorSchemeDefinition = {
  name: 'phosphor',
  dark: {
    mode: 'dark',
    primary: {
      main: '#39ff7a',
      light: '#7dffa6',
      dark: '#1fcc58',
      contrastText: '#03140a',
    },
    secondary: {
      main: '#7fd8ff',
      light: '#aee7ff',
      dark: '#4fb3e0',
      contrastText: '#03140a',
    },
    error: {
      main: '#ff5c5c',
      light: '#ff8a8a',
      dark: '#d93d3d',
      contrastText: '#1a0505',
    },
    warning: {
      main: '#ffb84d',
      light: '#ffcd80',
      dark: '#e09a2a',
      contrastText: '#1a0f00',
    },
    info: {
      main: '#5cc8ff',
      light: '#8ad8ff',
      dark: '#33a6e0',
      contrastText: '#031018',
    },
    success: {
      main: '#39ff7a',
      light: '#7dffa6',
      dark: '#1fcc58',
      contrastText: '#03140a',
    },
    background: {
      default: '#0a0f0a',
      paper: '#0f1a10',
    },
    text: {
      primary: '#b6f5b0',
      secondary: '#6fbf73',
    },
    divider: '#25402a',
  },
};
