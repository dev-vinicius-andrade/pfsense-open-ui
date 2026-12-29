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

  // The package autoloads classes from *.inc only, so a file using a shared trait has to require its *.php itself.
  // Without that the installer removes every endpoint of ours.
  it('requires the file of every trait it uses', () => {
    for (const folder of ['Models', 'Endpoints']) {
      const dir = resolve('companion', folder);
      for (const file of readdirSync(dir)) {
        const source = readFileSync(resolve(dir, file), 'utf8');
        for (const [, trait] of source.matchAll(/^\s+use (PfOpenUI\w+Trait);/gm)) {
          expect(source, `${file} uses ${trait}`).toContain(`require_once __DIR__ . '/${trait}.php';`);
        }
      }
    }
  });

  // `savedviews` is not a pfSense list tag: writing a numbered list there produces an invalid config.xml.
  it('stores saved graph views under view<N> keys', () => {
    const source = readFileSync(resolve('companion', 'Models', 'PfOpenUIGraphs.inc'), 'utf8');
    const writes = [...source.matchAll(/(?:config_set_path|set_or_delete)\('rrd\/savedviews', (.*)\);/g)].map((m) => m[1]);
    expect(writes.length).toBeGreaterThan(0);
    for (const value of writes) expect(value).toContain('$this->keyed($views)');
  });

  // write_config() answers success even when pfSense threw the new config away, so only the checked helper may call it.
  it('writes the config only through the checked helper', () => {
    const dir = resolve('companion', 'Models');
    for (const file of readdirSync(dir).filter((name) => name !== 'PfOpenUIConfigWrite.php')) {
      const source = readFileSync(resolve(dir, file), 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, '');
      const unchecked = source
        .replace(/pfoui_checked_write\(fn \(\) => \$this->write_config\(/g, '')
        .match(/(?<![\w])write_config\(/g);
      expect(unchecked, file).toBeNull();
      if (/pfoui_(checked_write|write_config)\(/.test(source)) {
        expect(source, file).toContain("require_once __DIR__ . '/PfOpenUIConfigWrite.php';");
      }
    }
  });

  // RESERVED_FIELD_NAMES of the package (Core/Globals.inc). The constructor throws on them, which `php -l` does not
  // catch, and the installer then removes every endpoint of ours.
  it('declares no field with a name the REST API package reserves', () => {
    const reserved = [
      'id', 'parent_id', '_links', 'apply', 'async', 'limit', 'offset', 'extra', 'placement', 'append', 'remove',
      'reverse', 'api_host', 'api_port', 'api_protocol', 'api_username', 'api_key', 'validate_certs', 'objects',
      'lookup_fields', 'parent_lookup_query', 'query_params',
    ];
    const dir = resolve('companion', 'Models');
    for (const file of readdirSync(dir)) {
      const source = readFileSync(resolve(dir, file), 'utf8');
      const fields = [...source.matchAll(/^\s*public \w+Field \$(\w+);/gm)].map((match) => match[1]);
      expect(fields.filter((name) => reserved.includes(name)), file).toEqual([]);
    }
  });
});
