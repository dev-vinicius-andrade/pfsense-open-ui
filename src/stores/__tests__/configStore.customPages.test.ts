import { describe, it, expect, beforeEach } from 'vitest';
import { useConfigStore } from '../configStore';

const ops = { id: 'ops', title: 'Ops', icon: 'Dashboard' };
const lab = { id: 'lab', title: 'Lab', icon: 'Router' };

const pages = () => useConfigStore.getState().config.customPages ?? [];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useConfigStore.getState().resetToDefaults();
});

describe('configStore custom pages', () => {
  it('adds pages in order', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);
    expect(pages()).toEqual([ops, lab]);
  });

  it('ignores a page whose id already exists', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage({ ...ops, title: 'Other' });
    expect(pages()).toEqual([ops]);
  });

  it('updates title and icon of one page only', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);
    useConfigStore.getState().updateCustomPage('ops', { title: 'Operations', icon: 'Shield' });
    expect(pages()).toEqual([{ id: 'ops', title: 'Operations', icon: 'Shield' }, lab]);
  });

  it('never changes the id on update', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().updateCustomPage('ops', { id: 'hijack' } as never);
    expect(pages()[0].id).toBe('ops');
  });

  it('removes the page and only its stored layout', () => {
    localStorage.setItem('pfsense-layout-custom:ops', '{}');
    localStorage.setItem('pfsense-layout-custom:lab', '{}');
    localStorage.setItem('pfsense-layout-dashboard', '{}');
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);

    useConfigStore.getState().removeCustomPage('ops');

    expect(pages()).toEqual([lab]);
    expect(localStorage.getItem('pfsense-layout-custom:ops')).toBeNull();
    expect(localStorage.getItem('pfsense-layout-custom:lab')).toBe('{}');
    expect(localStorage.getItem('pfsense-layout-dashboard')).toBe('{}');
  });

  it('persists custom pages and restores them on rehydrate', async () => {
    useConfigStore.getState().addCustomPage(ops);
    expect(sessionStorage.getItem('pfsense-ui-config')).toContain('"ops"');

    useConfigStore.setState({ config: { ...useConfigStore.getState().config, customPages: [] } }, false);
    // setState persisted the empty list; put the page back in storage to simulate a reload.
    const stored = JSON.parse(sessionStorage.getItem('pfsense-ui-config')!);
    stored.state.config.customPages = [ops];
    sessionStorage.setItem('pfsense-ui-config', JSON.stringify(stored));

    await useConfigStore.persist.rehydrate();
    expect(pages()).toEqual([ops]);
  });
});
