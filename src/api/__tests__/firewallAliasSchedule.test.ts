import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
const del = vi.fn();
vi.mock('@/api/client', () => ({
  get: (...a: unknown[]) => get(...a),
  post: (...a: unknown[]) => post(...a),
  patch: (...a: unknown[]) => patch(...a),
  del: (...a: unknown[]) => del(...a),
  put: vi.fn(),
}));

import {
  normalizeAlias,
  toWireAlias,
  normalizeSchedule,
  toWireSchedule,
  toWireScheduleTimeRange,
  fetchAliases,
  fetchSchedules,
  createAlias,
  updateAlias,
  deleteAlias,
  updateSchedule,
  deleteSchedule,
  createScheduleTimeRange,
  updateScheduleTimeRange,
  deleteScheduleTimeRange,
} from '../modules/firewall';
import { describeTimeRange, formatWeekdays, parseDates, isValidHourRange } from '@/pages/firewall/scheduleFormat';

beforeEach(() => [get, post, patch, del].forEach((m) => m.mockReset()));

describe('alias mappers', () => {
  it('normalizes the real API shape (descr/address/detail)', () => {
    expect(
      normalizeAlias({ id: 3, name: 'Web', type: 'host', descr: 'servers', address: ['1.1.1.1', 'a.example'], detail: ['one'] }),
    ).toEqual({
      id: 3,
      name: 'Web',
      type: 'host',
      description: 'servers',
      content: ['1.1.1.1', 'a.example'],
      details: ['one', ''],
    });
  });

  it('tolerates missing lists', () => {
    expect(normalizeAlias({ id: 0, name: 'x', type: 'port' })).toMatchObject({ content: [], details: [], description: '' });
  });

  it('maps to the wire, dropping blank entries together with their detail', () => {
    expect(
      toWireAlias({ name: 'A', type: 'network', description: 'd', content: ['10.0.0.0/8', ' ', '192.168.0.0/16'], details: ['a', 'b', 'c'] }),
    ).toEqual({ name: 'A', type: 'network', descr: 'd', address: ['10.0.0.0/8', '192.168.0.0/16'], detail: ['a', 'c'] });
  });

  it('only sends the fields being changed', () => {
    expect(toWireAlias({ description: 'x' })).toEqual({ descr: 'x' });
  });
});

describe('schedule mappers', () => {
  const raw = {
    id: 1,
    name: 'Biz',
    descr: 'hours',
    active: false,
    schedlabel: 'abc',
    timerange: [
      { parent_id: 1, id: 0, position: [1, 2], month: null, day: null, hour: '08:00-17:00', rangedescr: '' },
      { parent_id: 1, id: 1, position: null, month: [12, 1], day: [25, 1], hour: '00:00-23:59', rangedescr: 'holidays' },
    ],
  };

  it('normalizes null lists to empty arrays and renames fields', () => {
    const s = normalizeSchedule(raw);
    expect(s).toMatchObject({ id: 1, name: 'Biz', description: 'hours', active: false });
    expect(s.timerange[0]).toEqual({ id: 0, weekdays: [1, 2], months: [], days: [], hour: '08:00-17:00', description: '' });
    expect(s.timerange[1]).toEqual({ id: 1, weekdays: [], months: [12, 1], days: [25, 1], hour: '00:00-23:59', description: 'holidays' });
  });

  it('sends empty optional lists as null', () => {
    expect(toWireScheduleTimeRange({ weekdays: [], months: [12], days: [25], hour: '01:00-02:00' })).toEqual({
      position: null,
      month: [12],
      day: [25],
      hour: '01:00-02:00',
      rangedescr: '',
    });
  });

  it('maps a whole schedule', () => {
    expect(toWireSchedule({ name: 'S', description: 'd', timerange: [{ weekdays: [6, 7], hour: '00:00-23:59' }] })).toEqual({
      name: 'S',
      descr: 'd',
      timerange: [{ position: [6, 7], month: null, day: null, hour: '00:00-23:59', rangedescr: '' }],
    });
  });
});

describe('alias/schedule requests', () => {
  it('normalizes list responses', async () => {
    get.mockResolvedValueOnce({ data: [{ id: 0, name: 'A', type: 'host', address: ['1.1.1.1'] }] });
    expect((await fetchAliases()).data[0].content).toEqual(['1.1.1.1']);
    get.mockResolvedValueOnce({ data: [{ id: 0, name: 'S', timerange: [] }] });
    expect((await fetchSchedules()).data[0].name).toBe('S');
    expect(get).toHaveBeenCalledWith('/firewall/aliases');
    expect(get).toHaveBeenCalledWith('/firewall/schedules');
  });

  it('addresses aliases by id, deleting with a JSON body', async () => {
    await createAlias({ name: 'A', type: 'host', content: ['1.1.1.1'] });
    expect(post).toHaveBeenCalledWith('/firewall/alias', expect.objectContaining({ name: 'A', address: ['1.1.1.1'] }));
    await updateAlias(2, { description: 'x' });
    expect(patch).toHaveBeenCalledWith('/firewall/alias', { id: 2, descr: 'x' });
    await deleteAlias(2);
    expect(del).toHaveBeenCalledWith('/firewall/alias', { data: { id: 2 } });
  });

  it('addresses schedules and time ranges by id / parent_id', async () => {
    await updateSchedule(1, { name: 'N' });
    expect(patch).toHaveBeenCalledWith('/firewall/schedule', { id: 1, name: 'N' });
    await deleteSchedule(1);
    expect(del).toHaveBeenCalledWith('/firewall/schedule', { data: { id: 1 } });
    await createScheduleTimeRange(1, { weekdays: [3], hour: '01:00-02:00' });
    expect(post).toHaveBeenCalledWith('/firewall/schedule/time_range', expect.objectContaining({ parent_id: 1, position: [3] }));
    await updateScheduleTimeRange(1, 0, { weekdays: [3], hour: '03:00-04:00' });
    expect(patch).toHaveBeenCalledWith('/firewall/schedule/time_range', expect.objectContaining({ parent_id: 1, id: 0, hour: '03:00-04:00' }));
    await deleteScheduleTimeRange(1, 0);
    expect(del).toHaveBeenCalledWith('/firewall/schedule/time_range', { data: { parent_id: 1, id: 0 } });
  });
});

describe('schedule formatting', () => {
  it('summarizes weekdays and dates', () => {
    expect(formatWeekdays([1, 2, 3, 4, 5])).toBe('Mon-Fri');
    expect(formatWeekdays([6, 7])).toBe('Sat, Sun');
    expect(formatWeekdays([1, 3, 5])).toBe('Mon, Wed, Fri');
    expect(describeTimeRange({ id: 0, weekdays: [], months: [12], days: [25], hour: '00:00-23:59', description: '' })).toBe('12/25 00:00-23:59');
  });

  it('parses and validates dates and hours', () => {
    expect(parseDates('12/25, 1/1')).toEqual({ months: [12, 1], days: [25, 1] });
    expect(parseDates('')).toEqual({ months: [], days: [] });
    expect(parseDates('13/1')).toHaveProperty('error');
    expect(parseDates('2/30')).toHaveProperty('error');
    expect(parseDates('xmas')).toHaveProperty('error');
    expect(isValidHourRange('08:00-17:30')).toBe(true);
    expect(isValidHourRange('8am-5pm')).toBe(false);
  });
});
