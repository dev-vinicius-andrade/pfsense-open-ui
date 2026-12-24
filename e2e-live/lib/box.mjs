import { spawn } from 'node:child_process';
import { findAll, leaves, parseXml } from './xml.mjs';
import { ENTITIES, PREFIX, isTestObject } from './entities.mjs';

const CONFIG = '/conf/config.xml';

/**
 * Looks at the firewall over SSH. It runs three fixed commands: `cat` of config.xml, and (once,
 * before any write) `cp` plus `cmp` for the backup. config.xml holds secrets, so its text stays in
 * memory and is never written to a report.
 */
export class LabBox {
  constructor({ host, user, key }) {
    this.target = `${user}@${host}`;
    this.args = ['-i', key, '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'ConnectTimeout=15', this.target];
  }

  #run(command) {
    return new Promise((resolve, reject) => {
      // detached keeps Ctrl+C away from ssh: the cleanup still needs it.
      const child = spawn('ssh', [...this.args, command], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
      const out = [];
      let err = '';
      const timer = setTimeout(() => child.kill(), 60_000);
      child.stdout.on('data', (chunk) => out.push(chunk));
      child.stderr.on('data', (chunk) => (err += chunk));
      child.on('error', (error) => {
        clearTimeout(timer);
        reject(new Error(`ssh could not start: ${error.message}`));
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) resolve(Buffer.concat(out).toString('utf8'));
        else reject(new Error(`ssh ${this.target} failed (${code ?? 'timeout'}): ${err.trim().split('\n').at(-1) ?? ''}`));
      });
    });
  }

  async config() {
    return parseXml(await this.#run(`cat ${CONFIG}`));
  }

  async backup(stamp) {
    const file = `/root/config.before-ui-tests-${stamp}.xml`;
    await this.#run(`cp ${CONFIG} ${file}`);
    await this.#run(`cmp ${CONFIG} ${file}`);
    return file;
  }

  /** True when config.xml holds this certificate, i.e. the TLS endpoint really is this box. */
  async hasCertificate(pem) {
    const plain = (text) => text.replace(/-----[^-]+-----|\s/g, '');
    const wanted = plain(pem);
    return findAll(await this.config(), 'cert').some((node) =>
      findAll(node, 'crt').some((crt) => plain(Buffer.from(crt.text.trim(), 'base64').toString('utf8')).startsWith(wanted)),
    );
  }
}

/** The config.xml entries of an entity that carry the test prefix. */
export function testNodes(config, entity) {
  return findAll(config, entity.xml).filter((node) =>
    isTestObject(entity, Object.fromEntries(node.children.map((child) => [child.tag, child.text]))),
  );
}

/** Where `uitest_` is still mentioned anywhere in the configuration (the change log does not count). */
export function leftovers(config) {
  const known = Object.entries(ENTITIES).flatMap(([name, entity]) => testNodes(config, entity).map(() => name));
  if (known.length > 0) return known;
  const mentions = [...leaves(config, new Set(['revision']))].filter((text) => text.includes(PREFIX));
  return mentions.map(() => 'other place in config.xml');
}
