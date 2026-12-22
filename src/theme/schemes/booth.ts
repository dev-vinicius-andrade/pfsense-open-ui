import type { ColorSchemeDefinition } from './types';

// Booth: brass and amber on dark wood with an electric-blue neon accent, after a cosy corner bar (dark only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const booth: ColorSchemeDefinition = {
  name: 'booth',
  dark: {
    mode: 'dark',
    primary: {
      main: '#e0a43a',
      light: '#ebbd66',
      dark: '#b98322',
      contrastText: '#1a1003',
    },
    secondary: {
      main: '#3fb8ff',
      light: '#74cbff',
      dark: '#1f94dd',
      contrastText: '#02121f',
    },
    error: {
      main: '#ff6159',
      light: '#ff8b85',
      dark: '#d9433b',
      contrastText: '#1a0504',
    },
    warning: {
      main: '#ffb347',
      light: '#ffc878',
      dark: '#d98f28',
      contrastText: '#1f1200',
    },
    info: {
      main: '#58c4f0',
      light: '#85d5f5',
      dark: '#36a0cc',
      contrastText: '#02121c',
    },
    success: {
      main: '#7bc96f',
      light: '#a0d997',
      dark: '#5aa64f',
      contrastText: '#061405',
    },
    background: {
      default: '#140c07',
      paper: '#21150d',
    },
    text: {
      primary: '#f4e6d0',
      secondary: '#cdb595',
    },
    divider: '#3d2a1c',
  },
};
