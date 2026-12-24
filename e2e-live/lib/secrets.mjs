import fs from 'node:fs';
import path from 'node:path';
import { readZip } from './zip.mjs';

const MASK = '[redacted]';

/** Anything shaped like a token or an auth header is masked even if we never saw its value. */
const PATTERNS = [
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g,
  /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/-]{6,}=*/gi,
];

/** Words the product itself prints everywhere. Masking them would only point at the password. */
const COMMON_WORDS = new Set(['pfsense', 'pfsense-ui', 'admin', 'root', 'password', 'netgate', 'firewall', 'changeme']);

const htmlEscape = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export class Secrets {
  #values = new Set();
  /** False when the password is a word that is all over the UI, so a raw text search says nothing. */
  passwordSearchable = true;

  add(value) {
    if (typeof value !== 'string' || value.length < 4) return;
    for (const form of [value, encodeURIComponent(value), JSON.stringify(value).slice(1, -1), htmlEscape(value)]) {
      this.#values.add(form);
    }
  }

  addCredentials(username, password) {
    this.add(Buffer.from(`${username}:${password}`, 'utf8').toString('base64'));
    // Ways the password would look if a request or a form dump leaked it.
    this.add(`"password":${JSON.stringify(password)}`);
    this.add(`password=${encodeURIComponent(password)}`);
    this.add(`fill(${JSON.stringify(password)})`);
    this.passwordSearchable = password.length >= 6 && !COMMON_WORDS.has(password.toLowerCase());
    if (this.passwordSearchable) this.add(password);
  }

  #sorted() {
    return [...this.#values].sort((a, b) => b.length - a.length);
  }

  redact(input) {
    let text = String(input);
    for (const value of this.#sorted()) text = text.split(value).join(MASK);
    for (const pattern of PATTERNS) text = text.replace(pattern, MASK);
    return text;
  }

  /** True when the bytes hold a known secret or a real-looking token. */
  foundIn(buffer) {
    const text = buffer.toString('latin1');
    if (this.#sorted().some((value) => text.includes(Buffer.from(value, 'utf8').toString('latin1')))) return true;
    return PATTERNS.some((pattern) => new RegExp(pattern.source, pattern.flags).test(text));
  }

  /** Last line of defence: deletes every artifact (looking inside zips too) that still holds a secret. */
  purge(dir) {
    const removed = [];
    for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const file = path.join(entry.parentPath ?? entry.path, entry.name);
      if (this.#fileLeaks(file)) {
        fs.rmSync(file, { force: true });
        removed.push(path.relative(dir, file));
      }
    }
    return removed;
  }

  #fileLeaks(file) {
    const bytes = fs.readFileSync(file);
    if (!file.endsWith('.zip')) return this.foundIn(bytes);
    try {
      return readZip(bytes).some((entry) => this.foundIn(entry.data) || this.foundIn(Buffer.from(entry.name)));
    } catch {
      return true; // Cannot be checked, so it is not kept.
    }
  }
}
