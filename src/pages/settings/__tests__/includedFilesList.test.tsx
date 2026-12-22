import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { IncludedFilesList } from '../IncludedFilesList';

describe('IncludedFilesList', () => {
  it('renders nothing when config.toml has no includes', () => {
    const { container } = render(<IncludedFilesList report={{ files: [] }} />);
    expect(container.innerHTML).toBe('');
  });

  it('lists each included file with its status and message', () => {
    render(
      <IncludedFilesList
        report={{
          files: [
            { path: 'config.d/pages.toml', status: 'loaded' },
            { path: 'config.d/gone.toml', status: 'missing', message: 'file not found' },
            { path: '../x.toml', status: 'skipped', message: 'parent folders (..) are not allowed (in config.toml)' },
          ],
        }}
      />,
    );
    const list = screen.getByRole('region', { name: 'Included files' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('config.d/pages.toml')).toBeTruthy();
    expect(within(items[0]).getByText('loaded')).toBeTruthy();
    expect(within(items[1]).getByText('missing')).toBeTruthy();
    expect(within(items[1]).getByText('file not found')).toBeTruthy();
    expect(within(items[2]).getByText(/parent folders/)).toBeTruthy();
  });

  it('reads the last load report by default', () => {
    const { container } = render(<IncludedFilesList />);
    expect(container.innerHTML).toBe('');
  });
});
