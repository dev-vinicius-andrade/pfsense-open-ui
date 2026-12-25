import { readFile } from 'node:fs/promises';

export const ENV_FILE = new URL('../.env.local', import.meta.url);

/** `KEY=value` lines. A value is taken as written (a `#` may be part of a password), minus one pair of quotes. */
export function parseEnv(text) {
  const values = {};
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = /^\s*([A-Z_]+)\s*=(.*)$/.exec(line);
    if (!match) continue;
    const value = match[2].trim();
    values[match[1]] = /^(["']).*\1$/.test(value) ? value.slice(1, -1) : value;
  }
  return values;
}

/** The sign-in from e2e-live/.env.local, or undefined when the file is missing or not filled in. */
export async function readCredentials(file = ENV_FILE) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
  const { PFSENSE_USER: username, PFSENSE_PASSWORD: password } = parseEnv(text);
  return username && password ? { username, password } : undefined;
}
