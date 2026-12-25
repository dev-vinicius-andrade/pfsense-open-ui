import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { ENTITIES, isTestObject } from './entities.mjs';
import { testNodes } from './box.mjs';
import { findAll } from './xml.mjs';

/** Not a failure: the thing cannot be tested here (nothing to test on, or the UI does not offer it). */
class Outcome extends Error {
  constructor(status, reason) {
    super(reason);
    this.status = status;
  }
}

const WARN_ONLY = new Set(['external']);

/** One area of the app: runs its steps one after another and notes what happened. */
export class Area {
  constructor({ id, title, position, recorded, ui, box, session, readOnly, paths, secrets, signal, log, results, guard }) {
    Object.assign(this, { id, title, position, recorded, ui, box, session, readOnly, paths, secrets, signal, log, results, guard });
    this.count = 0;
    this.failed = new Set();
  }

  get page() {
    return this.recorded.page;
  }

  /** Throw one of these from a step. */
  skip(reason) {
    throw new Outcome('skip', reason);
  }
  gap(reason) {
    throw new Outcome('gap', reason);
  }

  /** A step that changes the firewall; left out of read-only runs. */
  write(name, options, run) {
    return this.step(name, { ...options, writes: true }, run);
  }

  /**
   * @param {string} name
   * @param {{ id?: string, needs?: string[], writes?: boolean }} options
   * @param {() => Promise<string | void>} run returns an optional note for the report
   */
  async step(name, options, run) {
    if (this.signal.aborted) return;
    this.count += 1;
    const label = `${this.title} (${this.position}) · ${this.count}. ${name}`;
    const result = { area: this.id, name, status: 'pass', notes: [], ms: 0 };
    let worked = false;
    const started = Date.now();
    this.recorded.problems.take();
    const missing = options.needs?.find((id) => this.failed.has(id));
    if (options.writes && this.readOnly) {
      result.status = 'skip';
      result.notes.push('read-only run');
    } else if (missing) {
      result.status = 'skip';
      result.notes.push(`needs "${missing}", which did not work`);
    } else {
      if (this.recorded.crashed) await this.recorded.newPage();
      await this.recorded.banner(label);
      try {
        const note = await run();
        if (note) result.notes.push(note);
        await this.ui.settle();
        worked = true;
      } catch (error) {
        result.status = error instanceof Outcome ? error.status : 'fail';
        result.notes.push(this.#explain(error));
      }
      if (this.signal.aborted) return;
      this.#judge(result);
      await this.#picture(result);
      if (result.status === 'fail') await this.ui.reset().catch(() => undefined);
    }
    // A console error does not keep the next steps from using what this one made.
    if (options.id && !worked) this.failed.add(options.id);
    result.ms = Date.now() - started;
    result.notes = result.notes.map((note) => this.secrets.redact(note));
    this.results.push(result);
    this.log(result);
  }

  #explain(error) {
    // Playwright appends a long call log; its "waiting for" line names the control that was not found.
    const [reason, log = ''] = stripVTControlCharacters(error.message).split('Call log:');
    const waiting = /waiting for .*/.exec(log)?.[0];
    return [reason.trim().split('\n').slice(0, 3).join(' '), waiting].filter(Boolean).join(' ').slice(0, 600);
  }

  #judge(result) {
    for (const problem of this.recorded.problems.take()) {
      result.notes.push(`${problem.kind}: ${problem.text}`);
      if (WARN_ONLY.has(problem.kind)) {
        if (result.status === 'pass') result.status = 'warn';
      } else if (result.status !== 'gap') result.status = 'fail';
    }
  }

  async #picture(result) {
    const slug = result.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    const file = path.join(this.paths.screenshots, `${this.id}-${String(this.count).padStart(2, '0')}-${slug}.jpg`);
    await this.recorded.screenshot(file).catch(() => undefined);
    if (fs.existsSync(file)) result.screenshot = file;
  }

  /**
   * Checks config.xml for the test object. `expected` maps a tag path to the wanted text, to
   * undefined (the tag must be absent) or to a function that judges the text.
   */
  async inConfig(entityName, expected) {
    const entity = ENTITIES[entityName];
    const describe = (value) => (value === undefined ? 'nothing' : `"${value}"`);
    const mismatches = (node) =>
      Object.entries(expected).flatMap(([xmlPath, wanted]) => {
        const actual = findAll(node, xmlPath)[0]?.text;
        const fits = typeof wanted === 'function' ? wanted(actual) : wanted === undefined ? actual === undefined : actual === String(wanted);
        return fits ? [] : [`<${xmlPath}> is ${describe(actual)}${typeof wanted === 'function' ? '' : `, expected ${describe(wanted)}`}`];
      });
    let reason;
    // The API answers before the file is written in a few cases, so look twice.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const nodes = testNodes(await this.box.config(), entity);
      const results = nodes.map(mismatches);
      if (results.some((r) => r.length === 0)) return 'found in config.xml as entered';
      reason = nodes.length === 0 ? `there is no test entry under <${entity.xml}>` : results[0].join('; ');
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    throw new Error(`Not in config.xml as entered: ${reason}`);
  }

  /** Makes something a form needs and the UI cannot make, straight through the API and past the same guard. */
  async prepare(entityName, body) {
    const { single } = ENTITIES[entityName];
    const refusal = await this.guard.refusal('POST', single, {}, body);
    if (refusal) throw new Error(`Refused by the suite: ${refusal}`);
    await this.session.call('POST', single, { body });
  }

  /** Removes what `prepare` made. */
  async discard(entityName) {
    const { single, list } = ENTITIES[entityName];
    const items = (await this.session.list(list)).map((item, index) => ({ ...item, id: item.id ?? index }));
    // Ids are list positions, so the last one goes first.
    for (const { id } of items.filter((item) => isTestObject(ENTITIES[entityName], item)).reverse()) {
      const refusal = await this.guard.refusal('DELETE', single, { id });
      if (refusal) throw new Error(`Refused by the suite: ${refusal}`);
      await this.session.call('DELETE', single, { query: { id } });
    }
  }

  async notInConfig(entityName) {
    const nodes = testNodes(await this.box.config(), ENTITIES[entityName]);
    if (nodes.length > 0) throw new Error(`Still in config.xml under <${ENTITIES[entityName].xml}>`);
    return 'gone from config.xml';
  }

  async visible(locator, what) {
    await locator.waitFor({ timeout: 15_000 }).catch(() => {
      throw new Error(`The page does not show ${what}`);
    });
  }

  async hidden(locator, what, timeout = 15_000) {
    await locator.waitFor({ state: 'hidden', timeout }).catch(() => {
      throw new Error(`The page still shows ${what}`);
    });
  }
}
