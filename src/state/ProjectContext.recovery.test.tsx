/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectProvider, useProject } from './ProjectContext';
import { ACTIVE_STORAGE_KEY } from './projectStorage';

function Harness() {
  const context = useProject();
  return (
    <>
      <span>{context.persistenceBlocked ? 'Paused' : 'Enabled'}</span>
      <button onClick={context.createNewProject}>New</button>
      <button onClick={context.loadSampleProject}>Sample</button>
      <button onClick={context.resumeAutosave}>Resume</button>
    </>
  );
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('provider recovery isolation', () => {
  it('preserves the original through initial mount, edits and lifecycle replacement until explicit resume', () => {
    vi.useFakeTimers();
    const raw = '  { "schemaVersion": "0.2.9.10" }  ';
    localStorage.setItem(ACTIVE_STORAGE_KEY, raw);
    render(
      <ProjectProvider>
        <Harness />
      </ProjectProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(localStorage.getItem(ACTIVE_STORAGE_KEY)).toBe(raw);
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sample' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(localStorage.getItem(ACTIVE_STORAGE_KEY)).toBe(raw);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('Enabled')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(ACTIVE_STORAGE_KEY) ?? '{}').project.name).toBe(
      'StudioWire Engineering Demo',
    );
  });
});
