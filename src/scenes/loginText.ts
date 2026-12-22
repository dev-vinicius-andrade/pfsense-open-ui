import type { LoginConfig } from '@/config/schema';

/** The name the app uses when no `[brand] name` is set. */
export const DEFAULT_BRAND_NAME = 'pfSense UI';

/** Original text that rolls up the deep space sign-in screen when no `[login] crawl` is set. */
export const DEFAULT_CRAWL =
  'Long ago, in a data centre far, far away, a lone firewall kept watch over the network. Sign in, and take command.';

/** Every text the sign-in screen shows, after defaults are applied. */
export interface LoginText {
  title: string;
  subtitle: string;
  usernameLabel: string;
  passwordLabel: string;
  buttonLabel: string;
  crawl: string;
}

/** Defaults of the sign-in text. The title has none of its own: it follows the app name. */
export const LOGIN_TEXT_DEFAULTS: Omit<LoginText, 'title'> = {
  subtitle: 'Sign in to manage your firewall',
  usernameLabel: 'Username',
  passwordLabel: 'Password',
  buttonLabel: 'Sign In',
  crawl: DEFAULT_CRAWL,
};

/** A blank or whitespace-only value counts as unset, so a cleared field shows its default. */
function present(value: string | undefined): string | undefined {
  return value !== undefined && value.trim() !== '' ? value : undefined;
}

/** The app name to show: `[brand] name`, or "pfSense UI" when it is unset or blank. */
export function resolveBrandName(name: string | undefined): string {
  return present(name)?.trim() ?? DEFAULT_BRAND_NAME;
}

/**
 * The header title. With no brand name the build-time title (`VITE_APP_TITLE`) is shown as before;
 * with one, the brand name is shown and a trailing build tag of that title, like " (Dev)", is kept.
 */
export function resolveHeaderTitle(brandName: string | undefined, envTitle: string | undefined): string {
  const env = present(envTitle);
  const brand = present(brandName);
  if (!brand) return env ?? DEFAULT_BRAND_NAME;
  const suffix = env?.match(/\s*\([^()]*\)\s*$/)?.[0].trimEnd() ?? '';
  return `${brand.trim()}${suffix}`;
}

/** Text of the sign-in screen: each `[login]` value when set, else its default; the title falls back to the app name. */
export function resolveLoginText(login: LoginConfig | undefined, brandName?: string): LoginText {
  return {
    title: present(login?.title) ?? resolveBrandName(brandName),
    subtitle: present(login?.subtitle) ?? LOGIN_TEXT_DEFAULTS.subtitle,
    usernameLabel: present(login?.usernameLabel) ?? LOGIN_TEXT_DEFAULTS.usernameLabel,
    passwordLabel: present(login?.passwordLabel) ?? LOGIN_TEXT_DEFAULTS.passwordLabel,
    buttonLabel: present(login?.buttonLabel) ?? LOGIN_TEXT_DEFAULTS.buttonLabel,
    crawl: present(login?.crawl) ?? LOGIN_TEXT_DEFAULTS.crawl,
  };
}
