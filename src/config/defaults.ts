import type { AppConfig } from './schema';

export const defaultPanelDefaults = {
  padding: 8,
  fontSize: 14,
  letterSpacing: 0,
  shadowDepth: 0,
  borderRadius: 8,
  opacity: 1.0,
} as const;

export const defaultConfig: AppConfig = {
  theme: { scheme: 'default-teal', mode: 'auto' },
  layout: { preset: 'enterprise', tabOrientation: 'top', panelDefaults: { ...defaultPanelDefaults } },
  menu: {},
  dashboard: {},
  defaults: { landingPage: '/dashboard' },
};