import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('companion files', () => {
  // The REST API package creates `new <file name>()` for every *.inc in these folders, on any request.
  it.each(['Models', 'Endpoints'])('every %s/*.inc declares the class it is named after', (folder) => {
    const dir = resolve('companion', folder);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.inc'))) {
      const name = file.slice(0, -'.inc'.length);
      expect(readFileSync(resolve(dir, file), 'utf8'), file).toMatch(new RegExp(`^class ${name}\\b`, 'm'));
    }
  });
});
