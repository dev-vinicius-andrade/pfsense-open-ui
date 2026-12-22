import type { ColorSchemeDefinition } from './types';

// Door: warm purples with a golden yellow accent, after a cosy big-city apartment (light and dark). Colour pairs checked for WCAG AA in both modes: text 4.5:1 on both backgrounds, accents 3:1, contrastText 4.5:1.
export const door: ColorSchemeDefinition = {
  name: 'door',
  light: {
    mode: 'light',
    primary: {
      main: '#6b3fa0',
      light: '#8f66c2',
      dark: '#4f2a7d',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#8a5d00',
      light: '#b07c12',
      dark: '#664400',
      contrastText: '#ffffff',
    },
    error: {
      main: '#c62848',
      light: '#dd5570',
      dark: '#9c1c36',
      contrastText: '#ffffff',
    },
    warning: {
      main: '#a85a00',
      light: '#c97a1f',
      dark: '#804400',
      contrastText: '#ffffff',
    },
    info: {
      main: '#1f6fc2',
      light: '#4a8fd6',
      dark: '#15539a',
      contrastText: '#ffffff',
    },
    success: {
      main: '#2e7d4f',
      light: '#4f9a6d',
      dark: '#1f5e3a',
      contrastText: '#ffffff',
    },
    background: {
      default: '#f7f1fb',
      paper: '#ffffff',
    },
    text: {
      primary: '#2a1840',
      secondary: '#5a4772',
    },
    divider: '#ddd0ea',
  },
  dark: {
    mode: 'dark',
    primary: {
      main: '#b794f6',
      light: '#ceb5fa',
      dark: '#9670dc',
      contrastText: '#170a2b',
    },
    secondary: {
      main: '#f5c542',
      light: '#f8d470',
      dark: '#d4a520',
      contrastText: '#1f1600',
    },
    error: {
      main: '#ff6b81',
      light: '#ff95a5',
      dark: '#d94a61',
      contrastText: '#1a0508',
    },
    warning: {
      main: '#ffa94d',
      light: '#ffc07d',
      dark: '#d98a30',
      contrastText: '#1f1000',
    },
    info: {
      main: '#7cc4ff',
      light: '#a3d5ff',
      dark: '#559fdd',
      contrastText: '#04121f',
    },
    success: {
      main: '#7ad69a',
      light: '#a0e3b7',
      dark: '#55b277',
      contrastText: '#05170c',
    },
    background: {
      default: '#1c1230',
      paper: '#281a42',
    },
    text: {
      primary: '#f6eefc',
      secondary: '#cdbde3',
    },
    divider: '#45325f',
  },
};
