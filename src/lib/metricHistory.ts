import { useEffect, useSyncExternalStore } from 'react';

/**
 * Short in-memory history of numeric metrics (CPU, memory, ...) for sparklines.
 *
 * Samples come from the status queries the app already polls; nothing here fetches. The store
 * lives at module level, so a series survives panel remounts and page changes, and resets on a
 * full reload. Each series keeps at most `capacity` samples (oldest dropped first).
 *
 * A sample is keyed by the query's `dataUpdatedAt`: several components observing the same fetch
 * record it once, and a sample older than (or as old as) the newest one is ignored.
 */
export interface MetricSample {
  /** Epoch ms when the value was fetched. */
  t: number;
  v: number;
}

export const METRIC_HISTORY_CAPACITY = 60;

const EMPTY: readonly MetricSample[] = Object.freeze([]);
const series = new Map<string, readonly MetricSample[]>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Appends one sample; returns false when it was ignored (not finite, or not newer than the last). */
export function recordMetricSample(key: string, t: number, v: number, capacity = METRIC_HISTORY_CAPACITY): boolean {
  if (!Number.isFinite(t) || !Number.isFinite(v) || t <= 0) return false;
  const previous = series.get(key) ?? EMPTY;
  const last = previous[previous.length - 1];
  if (last && t <= last.t) return false;
  const keep = Math.max(1, capacity) - 1;
  const head = previous.length > keep ? previous.slice(previous.length - keep) : previous;
  // A new array each time: useSyncExternalStore compares snapshots by identity.
  series.set(key, [...head, { t, v }]);
  emit();
  return true;
}

export function getMetricHistory(key: string): readonly MetricSample[] {
  return series.get(key) ?? EMPTY;
}

/** Drops every series (tests, sign-out). */
export function resetMetricHistory(): void {
  if (series.size === 0) return;
  series.clear();
  emit();
}

/** The series for `key`; re-renders when a sample is added. */
export function useMetricHistory(key: string): readonly MetricSample[] {
  return useSyncExternalStore(
    subscribe,
    () => getMetricHistory(key),
    () => getMetricHistory(key),
  );
}

/**
 * Records `value` under `key` once per fetch. Pass the query's `dataUpdatedAt` as `fetchedAt`;
 * 0 (no data yet) or an undefined value records nothing.
 */
export function useRecordMetric(key: string, fetchedAt: number, value: number | undefined): void {
  useEffect(() => {
    if (fetchedAt > 0 && value !== undefined) recordMetricSample(key, fetchedAt, value);
  }, [key, fetchedAt, value]);
}
