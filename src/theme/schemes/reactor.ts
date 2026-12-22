import type { ColorSchemeDefinition } from './types';

// Reactor: cold cyan and electric blue on a deep navy engine-room panel, hazard orange for warnings (dark only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const reactor: ColorSchemeDefinition = {
  name: 'reactor',
  dark: {
    mode: 'dark',
    primary: {
      main: '#3df0ff',
      light: '#7af5ff',
      dark: '#12c4d4',
      contrastText: '#00181c',
    },
    secondary: {
      main: '#4d8dff',
      light: '#85b0ff',
      dark: '#2a68d9',
      contrastText: '#02101f',
    },
    error: {
      main: '#ff5d4a',
      light: '#ff8a7a',
      dark: '#d93d2c',
      contrastText: '#1a0503',
    },
    warning: {
      main: '#ffab2e',
      light: '#ffc366',
      dark: '#d98a0f',
      contrastText: '#1f1200',
    },
    info: {
      main: '#3df0ff',
      light: '#7af5ff',
      dark: '#12c4d4',
      contrastText: '#00181c',
    },
    success: {
      main: '#3dffa0',
      light: '#7affc0',
      dark: '#14d97c',
      contrastText: '#021a0e',
    },
    background: {
      default: '#02080f',
      paper: '#071420',
    },
    text: {
      primary: '#d6f7ff',
      secondary: '#86b8c8',
    },
    divider: '#12384a',
  },
};
