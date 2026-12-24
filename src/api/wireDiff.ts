type Wire = Record<string, unknown>;

/** Missing, null and '' all mean "not set". */
const blank = (v: unknown) => (v === undefined || v === '' ? null : v);
const same = (a: unknown, b: unknown) => JSON.stringify(blank(a)) === JSON.stringify(blank(b));

/**
 * The fields of `after` that differ from `before`, both in wire form.
 *
 * An edit form shows less than the API stores (one cipher out of a list, one of two address families).
 * Sending back everything the form holds would overwrite those values with the reduced version, so an
 * update sends only what the user changed and leaves the rest of the object alone.
 */
export function changedFields(before: Wire, after: Wire): Wire {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) => !same(value, before[key])));
}
