import { CLEANUP_ORDER, ENTITIES, isTestObject } from './entities.mjs';
import { leftovers } from './box.mjs';

/**
 * Deletes every object that carries the test prefix, through the API and through the same guard as
 * the browser. Never throws: each problem is returned, and the rest is still cleaned.
 */
export async function cleanup({ session, guard, box }) {
  const removed = [];
  const problems = [];
  const applies = new Set();

  for (const name of CLEANUP_ORDER) {
    const entity = ENTITIES[name];
    let items;
    try {
      items = await session.list(entity.list);
    } catch (error) {
      // No such endpoint, or its package is not installed: then there is nothing of ours either.
      if (![404, 405, 424].includes(error.status)) problems.push(`${name}: could not be listed (${error.message})`);
      continue;
    }
    // Ids are list positions, so the last one goes first.
    const ours = items
      .map((item, index) => ({ ...item, id: item.id ?? index }))
      .filter((item) => isTestObject(entity, item))
      .sort((a, b) => Number(b.id) - Number(a.id));
    for (const item of ours) {
      const target = { id: item.id, ...(item.parent_id === undefined ? {} : { parent_id: item.parent_id }) };
      const request = entity.deleteInBody ? { body: target } : { query: target };
      try {
        const refusal = await guard.refusal('DELETE', entity.single, request.query, request.body);
        if (refusal) throw new Error(refusal);
        await session.call('DELETE', entity.single, request);
        removed.push(name);
        if (entity.apply) applies.add(entity.apply);
      } catch (error) {
        problems.push(`${name}: could not be deleted (${error.message})`);
      }
    }
  }

  for (const apply of applies) {
    await session.call('POST', apply).catch((error) => problems.push(`changes were not applied (${error.message})`));
  }

  if (box) {
    try {
      for (const place of leftovers(await box.config())) problems.push(`config.xml still has a test entry: ${place}`);
    } catch (error) {
      problems.push(`config.xml could not be checked (${error.message})`);
    }
  }
  return { removed, problems };
}
