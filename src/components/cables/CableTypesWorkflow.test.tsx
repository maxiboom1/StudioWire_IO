// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectProvider, useProject } from '../../state/ProjectContext';
import { CableTypesPanel } from '../settings/CableTypesPanel';
import { CablesWorkspace } from '../layout/CablesWorkspace';
import { sampleProject } from '../../domain/sampleProject';
import { ACTIVE_STORAGE_KEY } from '../../state/projectStorage';

function Host() {
  const { loadSampleProject, project } = useProject();
  return (
    <>
      <button onClick={loadSampleProject}>Sample</button>
      <CableTypesPanel />
      <CablesWorkspace />
      <output data-testid="selected-type">
        {project.cables.find((cable) => cable.number === 'V-001')?.cableTypeId}
      </output>
    </>
  );
}

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe('cable type assignment UI', () => {
  it('adds a type, assigns it inline, displays renames and protects referenced entries', async () => {
    const user = userEvent.setup();
    render(
      <ProjectProvider>
        <Host />
      </ProjectProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Sample' }));
    await user.type(screen.getByLabelText('New cable type name'), 'Canare L2.5');
    await user.click(screen.getByRole('button', { name: 'Add Cable Type' }));
    const select = screen.getByLabelText('Cable type for V-001') as HTMLSelectElement;
    const option = screen.getAllByRole('option', { name: 'Canare L2.5' })[0] as HTMLOptionElement;
    await user.selectOptions(select, option.value);
    expect(screen.getByTestId('selected-type').textContent).toBe(option.value);
    const rename = screen.getByLabelText('Canare L2.5 cable type name');
    fireEvent.change(rename, { target: { value: 'L2.5' } });
    fireEvent.blur(rename);
    expect((screen.getByLabelText('Cable type for V-001') as HTMLSelectElement).selectedOptions[0].text).toBe(
      'L2.5',
    );
    await user.click(
      within(screen.getByLabelText('L2.5 cable type name').closest('.inline-form') as HTMLElement).getByRole(
        'button',
        { name: 'Delete' },
      ),
    );
    expect(screen.getByLabelText('L2.5 cable type name')).toBeTruthy();
    expect((screen.getByLabelText('General cable type name') as HTMLInputElement).disabled).toBe(true);
  });

  it('keeps retired cable type history visible and read-only', () => {
    const project = structuredClone(sampleProject);
    project.cables.find((cable) => cable.number === 'V-002')!.status = 'retired';
    window.localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(project));
    render(
      <ProjectProvider>
        <CablesWorkspace />
      </ProjectProvider>,
    );
    expect((screen.getByLabelText('Cable type for V-002') as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText('Cable type for V-002') as HTMLSelectElement).selectedOptions[0].text).toBe(
      'General',
    );
  });
});
