import type { AppConfig } from './schema';

export const defaultPanelDefaults = {
  padding: 16,
  fontSize: 14,
  letterSpacing: 0,
  shadowDepth: 2,
  borderRadius: 8,
  opacity: 1.0,
} as const;

export const defaultConfig: AppConfig = {
  theme: { scheme: 'default-teal', mode: 'auto' },
  layout: { preset: 'relaxed', tabOrientation: 'top', panelDefaults: { ...defaultPanelDefaults } },
  menu: {},
  dashboard: {},
  defaults: { landingPage: '/dashboard' },
};