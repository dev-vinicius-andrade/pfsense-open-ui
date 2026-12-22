import { beforeEach, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { defaultConfig } from '@/config/defaults';
import { useConfigStore } from '@/stores/configStore';
import { PacksTab } from '../PacksTab';

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({
    config: { ...defaultConfig, layout: { ...defaultConfig.layout, panelShape: 'custom:gem' }, customShapes: [{ id: 'gem', name: 'Gem' }] },
    baseConfig: defaultConfig,
  });
});

it('exports shapes without any page, and lists them in the import preview', () => {
  render(<PacksTab />);
  const generate = screen.getByRole('button', { name: 'Generate Pack' }) as HTMLButtonElement;
  expect(generate.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText('Include panel shape and your own shapes'));
  fireEvent.click(generate);
  const text = screen.getByLabelText('Exported layout pack').textContent ?? '';
  expect(text).toContain('[[customShapes]]');
  expect(text).toContain('panelShape = "custom:gem"');

  fireEvent.change(screen.getByLabelText('Pack TOML content'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Parse & Preview' }));
  expect(screen.getByText('Panel shapes:').parentElement?.textContent).toContain('Gem');
});
