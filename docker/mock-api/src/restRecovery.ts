/**
 * Demo answers for configuration history, Auto Config Backup and factory defaults. Used by `restStore.ts`; like it,
 * the copy in `docker/mock-api` must stay identical and it has no imports. Nothing is really erased or restored.
 */

type Input = Record<string, unknown>;
type Fail = (status: number, message: string) => Error;

const SAMPLE = '<pfsense>\n  <system>\n    <hostname>pfSense</hostname>\n    <bcrypt-hash>[hidden 1]</bcrypt-hash>\n  </system>\n</pfsense>\n';
const DEMO_KEY = 'de'.repeat(32);

export function createRecovery(fail: Fail) {
  const now = Math.floor(Date.now() / 1000);
  let revisions = [
    { time: now - 3600, description: 'admin@192.0.2.10: Firewall: Rules - saved', version: '23.3', filesize: 48213 },
    { time: now - 86400, description: 'admin@192.0.2.10: Added a static route', version: '23.3', filesize: 47980 },
    { time: now - 172800, description: '(system): Installed package', version: '23.3', filesize: 47112 },
  ];
  let count = '';
  let key = DEMO_KEY;
  let password = false;
  let settings: Input = {
    enable: false, frequency: 'every', minute: '', hour: '0', day: '*', month: '*', dow: '*', hint: '', numman: '', newest_first: false,
  };
  let backups = [
    { revision: '2026-12-27 03:00:00', time: 'Sun, 27 Dec 2026 03:00:00 +0000', reason: 'Scheduled Backup via AutoConfigBackup' },
    { revision: '2026-12-20 03:00:00', time: 'Sun, 20 Dec 2026 03:00:00 +0000', reason: 'Before the VLAN change' },
  ];
  const download = (name: string) => ({ filename: name, content: btoa('<pfsense></pfsense>') });
  const known = <T>(row: T | undefined): T => {
    if (!row) throw fail(400, 'Unknown revision.');
    return row;
  };
  const revision = (time: unknown) => known(revisions.find((r) => String(r.time) === String(time)));
  const view = () => ({ ...settings, has_password: password });

  const history = (input: Input): unknown => {
    switch (input.action) {
      case 'info': return { count, default_count: 30, current: now, used: '2.1M' };
      case 'view': revision(input.time); return { content: SAMPLE };
      case 'diff':
        revision(input.time);
        if (input.newtime !== 'current') revision(input.newtime);
        return { diff: '@@ -2,3 +2,3 @@\n   <system>\n-    <hostname>old</hostname>\n+    <hostname>pfSense</hostname>' };
      case 'download': return download(`config-pfSense.home.arpa-${revision(input.time).time}.xml`);
      case 'revert': revision(input.time); return { reverted: true };
      case 'set_count':
        if (!/^[0-9]{0,6}$/.test(String(input.count ?? ''))) throw fail(400, 'Invalid Backup Count specified.');
        count = String(input.count ?? '');
        return { count };
      default: throw fail(400, 'Field `action` must be one of the supported actions.');
    }
  };

  const acb = (input: Input): unknown => {
    const entry = () => known(backups.find((b) => b.revision === input.revision));
    switch (input.action) {
      case 'list': return { entries: input.device_key && input.device_key !== key ? [] : backups, staged: 0 };
      case 'view': entry(); return { content: SAMPLE };
      case 'download': entry(); return download('config-backup-acb-pfSense.home.arpa.xml');
      case 'restore': entry(); return { restored: true };
      case 'delete': {
        const gone = entry();
        backups = backups.filter((b) => b !== gone);
        return { message: `Backup revision ${gone.revision} has been removed.` };
      }
      case 'backup_now':
        if (!settings.enable) throw fail(400, 'AutoConfigBackup is disabled.');
        backups = [{ revision: new Date().toISOString(), time: new Date().toUTCString(), reason: String(input.reason || 'Manual backup') }, ...backups];
        return { queued: true };
      case 'device_key': return { device_key: key };
      case 'change_key':
        if (input.device_key && !/^[0-9a-f]{64}$/i.test(String(input.device_key))) throw fail(400, 'Invalid Device Key value.');
        key = String(input.device_key || '1f'.repeat(32));
        return { device_key: key };
      default: throw fail(400, 'Field `action` must be one of the supported actions.');
    }
  };

  /** Returns `undefined` for a path that is not one of these. */
  return (method: string, path: string, input: Input): unknown => {
    if (path === '/diagnostics/config_history/revisions') {
      if (method === 'GET') return revisions.map((r, id) => ({ id, ...r }));
      if (method !== 'DELETE') throw fail(405, 'Method not allowed.');
      if (input.time === undefined) throw fail(400, 'At least one query parameter is required.');
      const gone = revisions.filter((r) => String(r.time) === String(input.time));
      revisions = revisions.filter((r) => !gone.includes(r));
      return gone;
    }
    if (path === '/openui/config_history' && method === 'POST') return { result: JSON.stringify(history(input)) };
    if (path === '/openui/auto_config_backup' && method === 'POST') return { result: JSON.stringify(acb(input)) };
    if (path === '/openui/auto_config_backup/settings') {
      if (method === 'GET') return view();
      const { encryption_password: secret, has_password: _ignored, ...changes } = input;
      if (secret && String(secret).length < 8) throw fail(400, 'Encryption Password must contain at least 8 characters.');
      if (!secret && !password) throw fail(400, 'Encryption password is required.');
      password = true;
      settings = { ...settings, ...changes };
      return view();
    }
    if (path === '/openui/factory_reset' && method === 'POST') {
      if (input.confirm !== 'RESET TO FACTORY DEFAULTS' || input.confirmed !== true) throw fail(400, 'The confirmation text does not match.');
      return { rebooting: true };
    }
    return undefined;
  };
}
