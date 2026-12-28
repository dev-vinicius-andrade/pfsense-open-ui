import type { ReactNode } from 'react';

export type RecordValues = Record<string, unknown>;

export interface RecordField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'bool' | 'select' | 'custom';
  options?: [value: string, label: string][];
  help?: string;
  required?: boolean;
  disabled?: boolean;
  /** The field is shown, and sent, only while this holds. */
  show?: (values: RecordValues) => boolean;
  /** What an empty text or number sends: by default `''` for text and `null` for numbers; `omit` leaves it out. */
  empty?: 'null' | 'omit';
  render?: (value: unknown, onChange: (value: unknown) => void) => ReactNode;
}

/** The request body for the visible, enabled fields. A number that is not one is sent as typed, so the API refuses it. */
export function toRecordBody(fields: RecordField[], values: RecordValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.disabled || (field.show && !field.show(values))) continue;
    const value = values[field.key];
    if (field.type === 'bool') {
      body[field.key] = Boolean(value);
    } else if (field.type === 'custom') {
      body[field.key] = value;
    } else {
      const text = String(value ?? '').trim();
      if (text === '') {
        if (field.empty === 'omit') continue;
        body[field.key] = field.empty === 'null' || field.type === 'number' ? null : '';
      } else {
        body[field.key] = field.type === 'number' && Number.isFinite(Number(text)) ? Number(text) : text;
      }
    }
  }
  return body;
}
