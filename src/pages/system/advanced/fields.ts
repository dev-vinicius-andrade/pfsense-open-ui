import type { Values } from '@/api/modules/systemSettings';

export type Option = [value: string, label: string];

export interface Field {
  name: string;
  label: string;
  type: 'switch' | 'number' | 'text' | 'password' | 'select' | 'multiselect';
  options?: Option[];
  help?: string;
  section?: string;
  /** Sent as a number: the REST API is strict about types. */
  numeric?: boolean;
  /** Hidden while this is false. */
  when?: (values: Values) => boolean;
  /** What to warn about before saving this new value, or nothing. */
  risk?: (next: unknown, values: Values) => string | undefined;
}

export const sw = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'switch', ...extra });
export const text = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', ...extra });
export const num = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'number', ...extra });
export const secret = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'password', ...extra });
export const pick = (name: string, label: string, options: Option[], extra: Partial<Field> = {}): Field =>
  ({ name, label, type: 'select', options, ...extra });
export const many = (name: string, label: string, options: Option[], extra: Partial<Field> = {}): Field =>
  ({ name, label, type: 'multiselect', options, ...extra });

export const inSection = (section: string, fields: Field[]): Field[] => fields.map((field) => ({ ...field, section }));

/** A warning shown when a switch is turned on. */
export const whenOn = (message: string) => (next: unknown) => (next === true ? message : undefined);
/** A warning shown for any change. */
export const always = (message: string) => () => message;

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The edited values the firewall does not have yet, typed as the API wants them. Blank secrets are kept. */
export function changesOf(fields: Field[], stored: Values, edits: Values): Values {
  const shown = { ...stored, ...edits };
  return Object.fromEntries(
    fields
      .filter((f) => f.name in edits && (!f.when || f.when(shown)))
      .filter((f) => (f.type === 'password' ? edits[f.name] !== '' : !same(edits[f.name], stored[f.name] ?? '')))
      .map((f) => [f.name, f.numeric && edits[f.name] !== '' ? Number(edits[f.name]) : edits[f.name]]),
  );
}

export function risksOf(fields: Field[], stored: Values, changes: Values): string[] {
  const next = { ...stored, ...changes };
  return fields.flatMap((f) => {
    const warning = f.name in changes ? f.risk?.(changes[f.name], next) : undefined;
    return warning ? [warning] : [];
  });
}
