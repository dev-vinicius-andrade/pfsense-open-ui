import type { Field } from '@/components/shared/SpecForm';
import type { FormValues } from '@/api/modules/openui';
import type { PackageRow } from '@/api/modules/bindRadius';

export interface PackageField extends Field {
  /**
   * How the value is sent. `number` and `nullable` send null when empty (`number` with `keepWhenEmpty` leaves it out),
   * `list` is one item per line, `entries` is one `network description` per line.
   */
  kind?: 'number' | 'nullable' | 'list' | 'entries';
  /** Write-only: never filled from the firewall, and left out while empty so the stored one stays. */
  secret?: boolean;
  keepWhenEmpty?: boolean;
  /** Value on a new object. */
  init?: FormValues[string];
}

export interface FieldGroup {
  title?: string;
  fields: PackageField[];
}

export const text = (key: string, label: string, extra: Partial<PackageField> = {}): PackageField => ({ key, label, ...extra });
export const check = (key: string, label: string, extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'check', ...extra });
export const choice = (key: string, label: string, options: (string | [string, string])[], extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'select', options: options.map((o) => (typeof o === 'string' ? [o, o || 'Default'] : o)), init: typeof options[0] === 'string' ? options[0] : options[0][0], ...extra });
export const number = (key: string, label: string, extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, kind: 'number', ...extra });
export const lines = (key: string, label: string, extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'lines', kind: 'list', ...extra });
export const secret = (key: string, label: string, extra: Partial<PackageField> = {}): PackageField =>
  ({ key, label, type: 'password', secret: true, ...extra });

const allFields = (groups: FieldGroup[]) => groups.flatMap((g) => g.fields);

/** Form values for an object, or for a new one when there is none. */
export function toFormValues(groups: FieldGroup[], row?: PackageRow): FormValues {
  return Object.fromEntries(
    allFields(groups).map((field): [string, FormValues[string]] => {
      const value = row?.[field.key];
      const empty = field.type === 'check' ? false : field.type === 'multi' ? [] : '';
      if (field.secret) return [field.key, ''];
      if (!row) return [field.key, field.init ?? empty];
      if (value === null || value === undefined) return [field.key, empty];
      if (field.type === 'check') return [field.key, Boolean(value)];
      if (field.type === 'multi') return [field.key, (Array.isArray(value) ? value : [value]).map(String)];
      if (field.kind === 'list') return [field.key, (Array.isArray(value) ? value : [value]).join('\n')];
      if (field.kind === 'entries') {
        const entries = value as { value: string; description?: string }[];
        return [field.key, entries.map((e) => `${e.value} ${e.description ?? ''}`.trim()).join('\n')];
      }
      return [field.key, String(value)];
    }),
  );
}

const isShown = (field: PackageField, values: FormValues) => !field.show || field.show(values);

/** The request body: only the fields that are shown, so those that do not apply are left alone. */
export function toBody(groups: FieldGroup[], values: FormValues): PackageRow {
  const body: PackageRow = {};
  for (const field of allFields(groups)) {
    if (!isShown(field, values)) continue;
    const value = values[field.key];
    if (field.type === 'check') body[field.key] = value === true;
    else if (field.type === 'multi') body[field.key] = value;
    else {
      const raw = String(value ?? '');
      const trimmed = raw.trim();
      if (field.secret) {
        if (raw !== '') body[field.key] = raw;
      } else if (field.kind === 'list' || field.kind === 'entries') {
        const items = raw.split('\n').map((line) => line.trim()).filter(Boolean);
        body[field.key] = field.kind === 'list' ? items : items.map((line) => {
          const [network, ...description] = line.split(/\s+/);
          return { value: network, description: description.join(' ') };
        });
      } else if (trimmed === '') {
        if (field.keepWhenEmpty) continue;
        body[field.key] = field.kind === 'number' || field.kind === 'nullable' ? null : '';
      } else {
        // A number that is not one is sent as typed, so the API refuses it.
        body[field.key] = field.kind === 'number' && Number.isFinite(Number(trimmed)) ? Number(trimmed) : field.type === 'lines' ? raw : trimmed;
      }
    }
  }
  return body;
}

/** Required fields still empty. A secret of an existing object may stay empty. */
export function incomplete(groups: FieldGroup[], values: FormValues, existing: boolean): boolean {
  return allFields(groups).some((field) => {
    if (!field.required || !isShown(field, values) || (field.secret && existing)) return false;
    const value = values[field.key];
    return Array.isArray(value) ? value.length === 0 : String(value ?? '').trim() === '';
  });
}
