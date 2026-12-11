/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StoredProjectRecovery } from './StoredProjectRecovery';

const context = vi.hoisted(() => ({
  persistenceBlocked: true,
  storageRecovery: { key: 'current', raw: '{' as string | null, message: 'Unsupported version' },
  downloadStoredProjectRecovery: vi.fn(),
  resumeAutosave: vi.fn(),
}));
vi.mock('../../state/ProjectContext', () => ({ useProject: () => context }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  context.storageRecovery.raw = '{';
});

describe('stored project recovery', () => {
  it('offers original download and requires explicit acknowledgement to replace', () => {
    render(<StoredProjectRecovery />);
    fireEvent.click(screen.getByRole('button', { name: /Autosave paused/ }));
    const replace = screen.getByRole('button', {
      name: 'Replace stored project and resume',
    }) as HTMLButtonElement;
    expect(replace.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Download original stored project' }));
    expect(context.downloadStoredProjectRecovery).toHaveBeenCalledOnce();
    expect(context.resumeAutosave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(replace.disabled).toBe(false);
    fireEvent.click(replace);
    expect(context.resumeAutosave).toHaveBeenCalledOnce();
  });

  it('retains the guard when canceled and handles unavailable raw contents', () => {
    context.storageRecovery.raw = null;
    render(<StoredProjectRecovery />);
    fireEvent.click(screen.getByRole('button', { name: /Autosave paused/ }));
    expect(screen.queryByRole('button', { name: 'Download original stored project' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Keep autosave paused' }));
    expect(context.resumeAutosave).not.toHaveBeenCalled();
  });
});
