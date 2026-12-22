import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  METRIC_HISTORY_CAPACITY,
  getMetricHistory,
  recordMetricSample,
  resetMetricHistory,
  useMetricHistory,
  useRecordMetric,
} from '../metricHistory';

describe('metricHistory', () => {
  beforeEach(() => resetMetricHistory());

  it('keeps at most the capacity, dropping the oldest samples first', () => {
    for (let i = 1; i <= 5; i++) recordMetricSample('cpu', i * 1000, i, 3);
    expect(getMetricHistory('cpu').map((s) => s.v)).toEqual([3, 4, 5]);
  });

  it('defaults to 60 samples', () => {
    expect(METRIC_HISTORY_CAPACITY).toBe(60);
    for (let i = 1; i <= 75; i++) recordMetricSample('mem', i, i);
    const series = getMetricHistory('mem');
    expect(series).toHaveLength(60);
    expect(series[0].v).toBe(16);
    expect(series[59].v).toBe(75);
  });

  it('records one fetch once and ignores older or invalid samples', () => {
    expect(recordMetricSample('cpu', 1000, 10)).toBe(true);
    expect(recordMetricSample('cpu', 1000, 10)).toBe(false); // same fetch seen by a second panel
    expect(recordMetricSample('cpu', 500, 99)).toBe(false); // older than the newest
    expect(recordMetricSample('cpu', 2000, Number.NaN)).toBe(false);
    expect(recordMetricSample('cpu', 0, 5)).toBe(false); // no data yet
    expect(getMetricHistory('cpu')).toEqual([{ t: 1000, v: 10 }]);
  });

  it('keeps series apart by key and returns a new array per sample', () => {
    recordMetricSample('a', 1, 1);
    const before = getMetricHistory('a');
    recordMetricSample('a', 2, 2);
    expect(getMetricHistory('a')).not.toBe(before);
    expect(before).toHaveLength(1);
    expect(getMetricHistory('b')).toEqual([]);
  });

  it('survives unmounts (module store) and re-renders subscribers on new samples', () => {
    const recorder = renderHook(({ t, v }) => useRecordMetric('cpu', t, v), { initialProps: { t: 1000, v: 10 } });
    recorder.rerender({ t: 2000, v: 20 });
    recorder.unmount();

    const { result } = renderHook(() => useMetricHistory('cpu'));
    expect(result.current.map((s) => s.v)).toEqual([10, 20]);
    act(() => {
      recordMetricSample('cpu', 3000, 30);
    });
    expect(result.current.map((s) => s.v)).toEqual([10, 20, 30]);
  });

  it('useRecordMetric records nothing before data arrives', () => {
    renderHook(() => useRecordMetric('cpu', 0, undefined));
    expect(getMetricHistory('cpu')).toEqual([]);
  });
});
