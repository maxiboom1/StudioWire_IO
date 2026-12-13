/** @vitest-environment jsdom */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectProvider } from '../../state/ProjectContext';
import { ACTIVE_STORAGE_KEY } from '../../state/projectStorage';
import { basicProject } from '../../test/basicProject';
import { StudioWireShell } from './StudioWireShell';

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', {
    configurable: true,
    value: () => false,
  });
  for (const key of ['setPointerCapture', 'releasePointerCapture', 'scrollIntoView']) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, value: () => undefined });
  }
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(ACTIVE_STORAGE_KEY);
});

describe('Project mode controls', () => {
  it('guards a Production reset and restores the original project after discarding an Upgrade', async () => {
    localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(basicProject));
    const user = userEvent.setup();
    render(
      <ProjectProvider>
        <StudioWireShell />
      </ProjectProvider>,
    );
    const dialog = async (mode: string, name: string) => {
      await user.click(screen.getByRole('button', { name: 'Project mode: ' + mode }));
      await user.click(await screen.findByRole('menuitem', { name }));
      return within(await screen.findByRole('dialog', { name }));
    };
    const production = await dialog('Planning', 'Start Production');
    await user.click(production.getByRole('button', { name: 'Start Production' }));
    const upgrade = await dialog('Production', 'Start Upgrade');
    await user.click(upgrade.getByRole('button', { name: 'Start Upgrade' }));
    await user.click(screen.getByRole('button', { name: 'Upgrade Changes' }));
    expect(screen.getByText('No hardware or wiring changes.')).toBeTruthy();
    const discard = await dialog('Upgrade', 'Discard Upgrade');
    await user.click(discard.getByRole('checkbox'));
    await user.click(discard.getByRole('button', { name: 'Discard Upgrade' }));
    const reset = await dialog('Production', 'Reset to Planning');
    const confirm = reset.getByRole<HTMLButtonElement>('button', { name: 'Reset to Planning' });
    expect(confirm.disabled).toBe(true);
    await user.click(reset.getByRole('checkbox'));
    await user.click(confirm);
    expect(screen.getByRole('button', { name: 'Project mode: Planning' })).toBeTruthy();
  });
});
