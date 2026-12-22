import type { ColorSchemeDefinition } from './types';

// Saga: bold yellow and steel blue on a near-black blue-black, after an epic space opera title card (dark only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const saga: ColorSchemeDefinition = {
  name: 'saga',
  dark: {
    mode: 'dark',
    primary: {
      main: '#ffe81f',
      light: '#fff176',
      dark: '#d4c000',
      contrastText: '#141100',
    },
    secondary: {
      main: '#6f9bd1',
      light: '#9ab9e0',
      dark: '#4f7bb0',
      contrastText: '#050a14',
    },
    error: {
      main: '#ff4d4d',
      light: '#ff7a7a',
      dark: '#d63030',
      contrastText: '#1a0505',
    },
    warning: {
      main: '#ffa62b',
      light: '#ffbe62',
      dark: '#d9861a',
      contrastText: '#1f1200',
    },
    info: {
      main: '#5cc8ff',
      light: '#8ad8ff',
      dark: '#36a3dd',
      contrastText: '#021624',
    },
    success: {
      main: '#5fd38d',
      light: '#8ae0ab',
      dark: '#3fae6c',
      contrastText: '#03170b',
    },
    background: {
      default: '#05070d',
      paper: '#0d1220',
    },
    text: {
      primary: '#e8ecf4',
      secondary: '#a9b4c8',
    },
    divider: '#223049',
  },
};
