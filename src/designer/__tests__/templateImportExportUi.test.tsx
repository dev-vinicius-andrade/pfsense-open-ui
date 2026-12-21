import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ComponentDesigner } from '../ComponentDesigner';
import { TemplateGallery } from '../TemplateGallery';
import { serializeTemplate, TEMPLATE_FILE_FORMAT } from '../templateFile';
import { useConfigStore } from '@/stores/configStore';
import type { CustomPanelTemplate } from '../types';

const tpl: CustomPanelTemplate = {
  id: 'tpl-1',
  title: 'Imported card',
  description: 'from a file',
  html: '<b>{{v}}</b>',
  css: 'b{color:red}',
  bindings: {},
  bindingDetails: [],
  designerMeta: { version: 1, dataSources: [], cssVariables: {} },
  refreshInterval: 30,
};

const fileOf = (text: string) => {
  const f = new File([text], 'x.json', { type: 'application/json' });
  // jsdom's File may lack text(); provide it so the component code path is identical.
  if (typeof f.text !== 'function') Object.defineProperty(f, 'text', { value: async () => text });
  return f;
};
const pick = (input: HTMLElement, text: string) =>
  fireEvent.change(input, { target: { files: [fileOf(text)] } });

beforeEach(() => {
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

describe('ComponentDesigner import/export', () => {
  it('fills the form from a valid file without saving', async () => {
    const onSave = vi.fn();
    render(<ComponentDesigner onSave={onSave} onCancel={() => {}} />);
    pick(screen.getByLabelText('Import template file'), serializeTemplate(tpl));
    await waitFor(() => expect(screen.getByText(/Imported "Imported card"/)).toBeTruthy());
    expect((screen.getByLabelText(/Template Title/) as HTMLInputElement).value).toBe('Imported card');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows an error and leaves the form alone for an invalid file', async () => {
    render(<ComponentDesigner onSave={() => {}} onCancel={() => {}} />);
    const before = (screen.getByLabelText(/Template Title/) as HTMLInputElement).value;
    pick(screen.getByLabelText('Import template file'), JSON.stringify({ format: TEMPLATE_FILE_FORMAT, version: 1, template: { title: 'x' } }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/html/));
    expect((screen.getByLabelText(/Template Title/) as HTMLInputElement).value).toBe(before);
  });

  it('exports only when the template is valid', () => {
    render(<ComponentDesigner onSave={() => {}} onCancel={() => {}} />);
    expect((screen.getByRole('button', { name: /export to file/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('TemplateGallery import', () => {
  it('passes a validated template with a fresh id to onImport', async () => {
    const onImport = vi.fn();
    render(<TemplateGallery onLoad={() => {}} onDuplicate={() => {}} onDelete={() => {}} onImport={onImport} />);
    pick(screen.getByLabelText('Import template file'), serializeTemplate(tpl));
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
    expect(onImport.mock.calls[0][0]).toMatchObject({ title: 'Imported card', html: '<b>{{v}}</b>' });
    expect(onImport.mock.calls[0][0].id).not.toBe('tpl-1');
  });

  it('reports an invalid file and does not call onImport', async () => {
    const onImport = vi.fn();
    render(<TemplateGallery onLoad={() => {}} onDuplicate={() => {}} onDelete={() => {}} onImport={onImport} />);
    pick(screen.getByLabelText('Import template file'), 'not json');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/valid JSON/));
    expect(onImport).not.toHaveBeenCalled();
  });

  it('offers per-template export and hides import when no handler is given', () => {
    useConfigStore.getState().saveTemplateAsWidget(tpl);
    render(<TemplateGallery onLoad={() => {}} onDuplicate={() => {}} onDelete={() => {}} />);
    expect(screen.getByRole('button', { name: 'Export Imported card' })).toBeTruthy();
    expect(screen.queryByLabelText('Import template file')).toBeNull();
  });
});
