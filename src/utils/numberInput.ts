/** A number input gives a string; `z.number()` refuses that. Empty is undefined, not 0. */
export function parseNumberInput(value: string): number | undefined {
  return value === '' ? undefined : Number(value);
}
