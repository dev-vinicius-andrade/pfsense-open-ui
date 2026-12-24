import { ENTITIES, entityForPath, isTestObject } from './entities.mjs';

/** POSTs that activate already saved changes. */
const APPLY = new Set([
  ...Object.values(ENTITIES).map((entity) => entity.apply).filter(Boolean),
  '/interface/apply',
]);

const LOCATORS = ['id', 'refid', 'name', 'username'];
const TIME_RANGE = '/firewall/schedule/time_range';

/**
 * Decides about every request that leaves the test browser or the cleanup. Reads pass. A write
 * passes only when it creates, changes or deletes an object that carries the test prefix, and the
 * result cannot affect the firewall. Anything not named here (interface settings, SSH, the web GUI,
 * halt, updates, bulk endpoints, NAT mode...) is refused.
 */
export class WriteGuard {
  /**
   * @param {object} options
   * @param {boolean} options.readOnly
   * @param {(listPath: string) => Promise<object[]>} options.fetchList
   */
  constructor({ readOnly, fetchList }) {
    this.readOnly = readOnly;
    this.fetchList = fetchList;
    this.context = { protectedInterfaces: new Set(['wan', 'lan']), fetchList };
  }

  /** Returns why the request is refused, or undefined when it may go out. */
  async refusal(method, apiPath, query = {}, body = undefined) {
    if (method === 'GET' || method === 'HEAD') return undefined;
    if (this.readOnly) return 'this is a read-only run';
    if (method === 'POST' && APPLY.has(apiPath)) return undefined;
    if (method === 'POST' && apiPath === '/diagnostics/ping') {
      return body?.host === '127.0.0.1' ? undefined : 'only 127.0.0.1 may be pinged';
    }

    // The same address twice with different values: which one wins is up to the firewall, so no.
    if (body && LOCATORS.some((key) => query[key] !== undefined && body[key] !== undefined && String(query[key]) !== String(body[key]))) {
      return 'the address and the body name different objects';
    }
    if (apiPath === TIME_RANGE) {
      const targets = await this.#targets(ENTITIES.schedule, { id: { ...query, ...body }.parent_id });
      return targets.length === 1 && isTestObject(ENTITIES.schedule, targets[0]) ? undefined : 'the schedule is not a test schedule';
    }

    const entity = entityForPath(apiPath);
    if (!entity) return `${method} ${apiPath} is not a write this suite is allowed to make`;
    if (method === 'POST') return this.#checkResult(entity, body ?? {});
    if (method !== 'PATCH' && method !== 'DELETE') return `${method} ${apiPath} is not allowed`;

    const targets = await this.#targets(entity, { ...query, ...body });
    if (targets.length === 0) {
      // The firewall answers "not found" by itself; without any address the request must not go out.
      return LOCATORS.some((key) => ({ ...query, ...body })[key] !== undefined) ? undefined : 'it does not say which object it means';
    }
    if (!targets.every((target) => isTestObject(entity, target))) {
      return `it would ${method === 'DELETE' ? 'delete' : 'change'} an object that is not a test object`;
    }
    if (method === 'DELETE') return undefined;
    for (const target of targets) {
      const reason = await this.#checkResult(entity, { ...target, ...body });
      if (reason) return reason;
    }
    return undefined;
  }

  async #targets(entity, request) {
    const list = await this.fetchList(entity.list);
    const same = (a, b) => a !== undefined && b !== undefined && String(a) === String(b);
    if (request.id !== undefined) {
      return list.filter(
        (item, index) =>
          same(item.id ?? index, request.id) && (request.parent_id === undefined || same(item.parent_id, request.parent_id)),
      );
    }
    if (request.refid !== undefined) return list.filter((item) => same(item.refid, request.refid));
    const name = request.name ?? request.username;
    return name === undefined ? [] : list.filter((item) => same(item.name ?? item.username ?? item.tunable, name));
  }

  async #checkResult(entity, object) {
    if (!isTestObject(entity, object)) return 'the object does not carry the uitest_ prefix';
    return entity.unsafe?.(object, this.context);
  }
}
