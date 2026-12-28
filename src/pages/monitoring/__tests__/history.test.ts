import { describe, expect, it } from 'vitest';
import type { GraphSeries } from '@/api/modules/openuiSystem';
import { chartRows, summarize, withTotals } from '../rrdData';
import { summarizeFilterLog } from '../logSummary';

const series = (name: string, values: GraphSeries['values']): GraphSeries =>
  ({ name, database: 'wan-traffic', category: 'traffic', axis: 1, values });

describe('RRD data', () => {
  const data = [series('inpass', [[1, 10], [2, null]]), series('inpass6', [[1, 5]]), series('outpass', [[1, 4]])];

  it('adds IPv4 and IPv6 into a total and leaves unknown points unknown', () => {
    const total = withTotals(data).find((s) => s.name === 'inpass total');
    expect(total?.values).toEqual([[1, 15], [2, null]]);
  });

  it('draws outbound downwards only when asked', () => {
    expect(chartRows(data, true)[0]['wan-traffic: outpass']).toBe(-4);
    expect(chartRows(data, false)[0]['wan-traffic: outpass']).toBe(4);
  });

  it('summarizes the known values', () => {
    expect(summarize([[1, 1], [2, null], [3, 3]])).toEqual({ min: 1, avg: 2, max: 3, p95: 3 });
    expect(summarize([[1, null]])).toBeNull();
  });
});

describe('firewall log summary', () => {
  it('counts IPv4 and IPv6 lines and skips other messages', () => {
    const v4 = '5,,,1000000103,em0,match,block,in,4,0x0,,64,1,0,DF,6,tcp,60,203.0.113.5,192.0.2.1,50000,443,0';
    const v6 = '6,,,1000000104,em0,match,pass,in,6,0x00,0x00000,64,udp,17,60,2001:db8::1,2001:db8::2,5000,53,40';
    const tables = summarizeFilterLog([v4, v4, v6, 'something else'], 5);
    const table = (title: string) => tables.find((t) => t.title === title)?.rows;
    expect(table('Actions')).toEqual([['block', 2], ['pass', 1]]);
    expect(table('Destination ports')).toEqual([['443', 2], ['53', 1]]);
    expect(table('Source IPs')?.[1]).toEqual(['2001:db8::1', 1]);
  });
});
