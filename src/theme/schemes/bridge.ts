import type { ColorSchemeDefinition } from './types';

// Bridge: peach, lavender and periwinkle bars on black, after a starship command console (dark only). Colour pairs checked for WCAG AA: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const bridge: ColorSchemeDefinition = {
  name: 'bridge',
  dark: {
    mode: 'dark',
    primary: {
      main: '#ff9966',
      light: '#ffb28a',
      dark: '#e07a45',
      contrastText: '#1a0d05',
    },
    secondary: {
      main: '#cc99cc',
      light: '#dbb5db',
      dark: '#a870a8',
      contrastText: '#150a15',
    },
    error: {
      main: '#ff6b6b',
      light: '#ff9494',
      dark: '#d94a4a',
      contrastText: '#1a0505',
    },
    warning: {
      main: '#ffcc66',
      light: '#ffdb94',
      dark: '#d9a73f',
      contrastText: '#1f1500',
    },
    info: {
      main: '#99aaff',
      light: '#b8c4ff',
      dark: '#7488e0',
      contrastText: '#0a0e24',
    },
    success: {
      main: '#99cc99',
      light: '#b5ddb5',
      dark: '#76ab76',
      contrastText: '#08150a',
    },
    background: {
      default: '#05040a',
      paper: '#110c1a',
    },
    text: {
      primary: '#ffe6d1',
      secondary: '#c9aed0',
    },
    divider: '#3a2a4a',
  },
};
