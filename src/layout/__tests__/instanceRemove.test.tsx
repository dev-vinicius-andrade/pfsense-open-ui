import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { PanelWrapper } from '../PanelWrapper';
import { PanelStyleEditor } from '../PanelStyleEditor';
import { PanelInstanceCommandsContext, type PanelInstanceCommands } from '../panelInstanceCommands';
import type { PanelDefinition, PanelLayout } from '../types';

function definition(id: string): PanelDefinition {
  return {
    id,
    title: `Title ${id}`,
    description: '',
    component: (() => <div>{`body ${id}`}</div>) as unknown as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 400, height: 200 },
    category: 'test',
  };
}

function layout(id: string): PanelLayout {
  return { id, x: 0, y: 0, width: 400, height: 200, visible: true };
}

function commandsStub(): PanelInstanceCommands & { removeInstance: ReturnType<typeof vi.fn> } {
  return { addInstance: vi.fn(), removeInstance: vi.fn(() => true) };
}

function withCommands(commands: PanelInstanceCommands, node: ReactNode) {
  return (
    <ThemeProvider theme={createTheme()}>
      <PanelInstanceCommandsContext.Provider value={commands}>{node}</PanelInstanceCommandsContext.Provider>
    </ThemeProvider>
  );
}

describe('removing panel instances', () => {
  it('panel chrome offers Remove for an instance, in one click, next to Hide', () => {
    const commands = commandsStub();
    render(withCommands(commands, <PanelWrapper definition={definition('inst-abc')} layout={layout('inst-abc')} isEditMode />));
    expect(screen.getByRole('button', { name: 'hide panel' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'remove panel' }));
    expect(commands.removeInstance).toHaveBeenCalledWith('inst-abc');
  });

  it('built-in panels keep only Hide', () => {
    render(withCommands(commandsStub(), <PanelWrapper definition={definition('gateways')} layout={layout('gateways')} isEditMode />));
    expect(screen.getByRole('button', { name: 'hide panel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'remove panel' })).toBeNull();
  });

  it('shows no Remove outside edit mode', () => {
    render(withCommands(commandsStub(), <PanelWrapper definition={definition('inst-abc')} layout={layout('inst-abc')} isEditMode={false} />));
    expect(screen.queryByRole('button', { name: 'remove panel' })).toBeNull();
  });

  it('the docked inspector offers "Remove this copy" for an instance only', () => {
    const commands = commandsStub();
    const editor = (id: string) => (
      <PanelStyleEditor panelId={id} layout={layout(id)} definition={definition(id)} onStyleChange={vi.fn()} onClose={vi.fn()} />
    );
    const { rerender } = render(withCommands(commands, editor('inst-abc')));
    fireEvent.click(screen.getByRole('button', { name: 'Remove this copy' }));
    expect(commands.removeInstance).toHaveBeenCalledWith('inst-abc');

    rerender(withCommands(commands, editor('gateways')));
    expect(screen.queryByRole('button', { name: 'Remove this copy' })).toBeNull();
  });
});
