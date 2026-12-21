import { describe, it, expect } from 'vitest';
import {
  parseTemplateFile,
  serializeTemplate,
  templateFileName,
  TEMPLATE_FILE_FORMAT,
  MAX_TEMPLATE_FILE_CHARS,
} from '../templateFile';
import type { CustomPanelTemplate } from '../types';

const template: CustomPanelTemplate = {
  id: 'tpl-original',
  title: 'CPU card',
  description: 'Shows CPU',
  html: '<div>{{cpu}}%</div>',
  css: '.x{color:red}',
  bindings: { cpu: '$.data.cpu.usage' },
  bindingDetails: [{ variableName: 'cpu', jsonPath: '$.data.cpu.usage', dataSourceId: 'GET /api/v2/status/system' }],
  designerMeta: { version: 1, dataSources: ['GET /api/v2/status/system'], cssVariables: {}, lastEdited: '2020-01-01' },
  refreshInterval: 60,
  accentColor: '#00bca0',
};

const file = (patch: Record<string, unknown> = {}, body: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: TEMPLATE_FILE_FORMAT,
    version: 1,
    template: { title: 'T', html: '<p>x</p>', ...body },
    ...patch,
  });

describe('template file', () => {
  it('round-trips a template and assigns a fresh id', () => {
    const result = parseTemplateFile(serializeTemplate(template));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { id, designerMeta, ...rest } = result.template;
    const { id: _origId, designerMeta: origMeta, ...origRest } = template;
    expect(id).not.toBe('tpl-original');
    expect(id).toMatch(/^tpl-/);
    expect(rest).toEqual(origRest);
    expect(designerMeta.dataSources).toEqual(origMeta.dataSources);
  });

  it('does not export the id', () => {
    expect(serializeTemplate(template)).not.toContain('tpl-original');
  });

  it('applies defaults for optional fields', () => {
    const r = parseTemplateFile(file());
    expect(r.ok && r.template).toMatchObject({ css: '', bindings: {}, bindingDetails: [], refreshInterval: 30 });
  });

  it.each([
    ['not json', 'nope{', /valid JSON/],
    ['wrong format', file({ format: 'something-else' }), /not a pfSense/i],
    ['newer version', file({ version: 99 }), /not a pfSense/i],
    ['missing html', file({}, { html: undefined }), /html/],
    ['empty title', file({}, { title: '   ' }), /title/],
    ['html over config limit', file({}, { html: 'x'.repeat(10241) }), /html/],
    ['css over config limit', file({}, { css: 'x'.repeat(5121) }), /css/],
    ['too many data sources', file({}, { designerMeta: { dataSources: ['a', 'b', 'c', 'd', 'e', 'f'] } }), /designerMeta/],
    ['refresh out of range', file({}, { refreshInterval: 1 }), /refreshInterval/],
    ['a JSON array', '[]', /not a pfSense/i],
  ])('rejects %s', (_name, text, message) => {
    const r = parseTemplateFile(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(message);
  });

  it('rejects oversized files before parsing', () => {
    const r = parseTemplateFile(' '.repeat(MAX_TEMPLATE_FILE_CHARS + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/too large/);
  });

  it('ignores unknown fields and an incoming id', () => {
    const r = parseTemplateFile(file({ extra: 1 }, { id: 'evil', onload: 'x' }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.template.id).not.toBe('evil');
      expect(r.template).not.toHaveProperty('onload');
    }
  });

  it('does not pollute Object.prototype through a __proto__ binding key', () => {
    parseTemplateFile(file({}, { bindings: JSON.parse('{"__proto__":{"polluted":"x"}, "a":"$.b"}') }));
    parseTemplateFile('{"format":"pfsense-open-ui-template","version":1,"template":{"title":"T","html":"x","bindings":{"__proto__":"y"}}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).y).toBeUndefined();
  });

  it('builds safe file names', () => {
    expect(templateFileName('My CPU / Card!')).toBe('my-cpu-card.template.json');
    expect(templateFileName('***')).toBe('template.template.json');
  });
});
