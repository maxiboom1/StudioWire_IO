/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createEmptyProject } from '../../domain/projectFactory';
import type { ProjectRoot } from '../../domain/types';
import { FrameTypesPanel } from './FrameTypesPanel';

const harness = vi.hoisted(() => ({ project: null as ProjectRoot | null, rename: vi.fn() }));
vi.mock('../../state/ProjectContext', () => ({
  useProject: () => ({
    project: harness.project,
    addFrameType: vi.fn(),
    updateFrameType: harness.rename,
    deleteFrameType: vi.fn(),
  }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('restores rejected frame type renames and submits trimmed valid names', () => {
  harness.project = createEmptyProject({ name: 'Frame catalog' });
  harness.project.settings.frameTypes = [
    { id: 'one', name: 'First' },
    { id: 'two', name: 'Second' },
  ];
  render(<FrameTypesPanel />);
  const input = screen.getByLabelText('First frame type name') as HTMLInputElement;
  fireEvent.change(input, { target: { value: ' SECOND ' } });
  fireEvent.blur(input);
  expect(input.value).toBe('First');
  expect(harness.rename).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: ' ' } });
  fireEvent.blur(input);
  expect(input.value).toBe('First');
  fireEvent.change(input, { target: { value: ' Custom ' } });
  fireEvent.blur(input);
  expect(input.value).toBe('Custom');
  expect(harness.rename).toHaveBeenCalledWith('one', 'Custom');
});
