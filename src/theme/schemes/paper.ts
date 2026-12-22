import type { ColorSchemeDefinition } from './types';

// Paper: ink on warm cream (light only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const paper: ColorSchemeDefinition = {
  name: 'paper',
  light: {
    mode: 'light',
    primary: {
      main: '#b5461f',
      light: '#cf6a42',
      dark: '#8f3415',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#25476a',
      light: '#4a6b8e',
      dark: '#18324d',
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
      main: '#25476a',
      light: '#4a6b8e',
      dark: '#18324d',
      contrastText: '#ffffff',
    },
    success: {
      main: '#3d6b2a',
      light: '#5a8a45',
      dark: '#2c501e',
      contrastText: '#ffffff',
    },
    background: {
      default: '#f6f0e4',
      paper: '#fffaf0',
    },
    text: {
      primary: '#2b2118',
      secondary: '#5e4f40',
    },
    divider: '#ddd0b8',
  },
};
