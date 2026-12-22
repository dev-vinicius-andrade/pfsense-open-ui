import type { ColorSchemeDefinition } from './types';

// Amber: monochrome amber CRT on black. Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const amber: ColorSchemeDefinition = {
  name: 'amber',
  dark: {
    mode: 'dark',
    primary: {
      main: '#ffb000',
      light: '#ffc84d',
      dark: '#d99400',
      contrastText: '#1a1000',
    },
    secondary: {
      main: '#ff7a1a',
      light: '#ff9d55',
      dark: '#d95f05',
      contrastText: '#1a0a00',
    },
    error: {
      main: '#ff5a4a',
      light: '#ff877a',
      dark: '#d93b2c',
      contrastText: '#1a0503',
    },
    warning: {
      main: '#ffb000',
      light: '#ffc84d',
      dark: '#d99400',
      contrastText: '#1a1000',
    },
    info: {
      main: '#e8c27a',
      light: '#f0d4a0',
      dark: '#c9a258',
      contrastText: '#1a1000',
    },
    success: {
      main: '#8fbf6a',
      light: '#aed493',
      dark: '#6e9e4a',
      contrastText: '#0b1005',
    },
    background: {
      default: '#0b0906',
      paper: '#15110a',
    },
    text: {
      primary: '#ffd98a',
      secondary: '#c79a42',
    },
    divider: '#3a2e18',
  },
};
