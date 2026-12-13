/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectPorts } from '../../domain/connections';
import { basicProject as sampleProject } from '../../test/basicProject';
import type { ProjectRoot } from '../../domain/types';
import type { ProjectContextValue } from '../../state/projectContextTypes';
import { noopViewCommands } from '../../test/projectContextStubs';
import { CrosspointPicker } from './CrosspointPicker';

const contextHarness = vi.hoisted(() => ({
  current: null as ProjectContextValue | null,
}));

vi.mock('../../state/ProjectContext', () => ({
  useProject: () => {
    if (!contextHarness.current) {
      throw new Error('missing test project context');
    }

    return contextHarness.current;
  },
}));

function projectFixture(): ProjectRoot {
  return structuredClone(sampleProject);
}

function createContext(
  project: ProjectRoot,
  commands: Partial<ProjectContextValue> = {},
): ProjectContextValue {
  return {
    ...noopViewCommands,
    project,
    statusMessage: '',
    importError: null,
    persistenceState: 'saved',
    changeMode: vi.fn(),
    createNewProject: vi.fn(),
    loadSampleProject: vi.fn(),
    importProjectJson: vi.fn(async () => true),
    exportProjectJson: vi.fn(),
    validateProject: vi.fn(),
    dismissImportError: vi.fn(),
    updateProjectInfo: vi.fn(),
    addCategory: vi.fn(),
    updateCategory: vi.fn(),
    addCategoryConnectorAssignment: vi.fn(),
    removeCategoryConnectorAssignment: vi.fn(),
    addConnectorGroup: vi.fn(),
    updateConnectorGroup: vi.fn(),
    addConnectorGroupMember: vi.fn(),
    removeConnectorGroupMember: vi.fn(),
    addConnectorType: vi.fn(),
    updateConnectorType: vi.fn(),
    addCablePrefix: vi.fn(),
    addLocation: vi.fn(),
    updateLocation: vi.fn(),
    deleteLocation: vi.fn(),
    addSubLocation: vi.fn(),
    updateSubLocation: vi.fn(),
    deleteSubLocation: vi.fn(),
    addRack: vi.fn(),
    updateRack: vi.fn(),
    deleteRack: vi.fn(),
    addDevice: vi.fn(),
    addTerminalBlock: vi.fn(),
    connectPorts: vi.fn(),
    disconnectPort: vi.fn(),
    moveMountedDevice: vi.fn(),
    moveNavigatorItemToFolder: vi.fn(),
    unassignDeviceFromRack: vi.fn(),
    updateDevice: vi.fn(),
    editDevice: vi.fn(),
    deleteDevice: vi.fn(),
    editTerminalBlock: vi.fn(),
    deleteTerminalBlock: vi.fn(),
    ...commands,
  };
}

afterEach(() => {
  cleanup();
  contextHarness.current = null;
  vi.clearAllMocks();
});

describe('CrosspointPicker command payloads', () => {
  it('filters visible candidates and dispatches the selected target port payload', async () => {
    const user = userEvent.setup();
    const project = projectFixture();
    const originPort = project.ports.find((port) => port.label === 'OUT-001')!;
    const targetPort = project.ports.find((port) => port.label === 'IN-001')!;
    const connectPortsCommand = vi.fn();

    contextHarness.current = createContext(project, { connectPorts: connectPortsCommand });
    render(
      <CrosspointPicker ariaLabel="Connect router output" className="test-trigger" portId={originPort.id} />,
    );

    await user.click(screen.getByLabelText('Connect router output'));
    await user.type(screen.getByLabelText('Search ports'), 'IN-001');
    await user.click(await screen.findByText('IN-001'));

    expect(connectPortsCommand).toHaveBeenCalledWith({
      fromPortId: originPort.id,
      toPortId: targetPort.id,
    });
  });

  it('dispatches the clear-connection payload for a connected origin port', async () => {
    const user = userEvent.setup();
    const project = projectFixture();
    const originPort = project.ports.find((port) => port.label === 'OUT-001')!;
    const targetPort = project.ports.find((port) => port.label === 'IN-001')!;
    const connected = connectPorts(project, { fromPortId: originPort.id, toPortId: targetPort.id });
    const disconnectPort = vi.fn();

    if (!connected.ok) {
      throw new Error(connected.error);
    }

    contextHarness.current = createContext(connected.project, { disconnectPort });
    render(
      <CrosspointPicker ariaLabel="Connect router output" className="test-trigger" portId={originPort.id} />,
    );

    await user.click(screen.getByLabelText('Connect router output'));
    await user.click(await screen.findByText('Clear connection'));

    expect(disconnectPort).toHaveBeenCalledWith({ portId: originPort.id });
  });
});

function connectedPorts(mode: 'upgrade' | 'production') {
  let project = projectFixture();
  const port = (label: string) => project.ports.find((candidate) => candidate.label === label)!.id;
  for (const row of ['001', '002']) {
    const result = connectPorts(project, { fromPortId: port(`OUT-${row}`), toPortId: port(`IN-${row}`) });
    if (!result.ok) throw new Error(result.error);
    project = result.project;
  }
  project.project.mode = mode;
  contextHarness.current = createContext(project);
  render(<CrosspointPicker ariaLabel="Change wiring" className="test-trigger" portId={port('OUT-001')} />);
  return contextHarness.current;
}

describe('crosspoint review', () => {
  it('prevents Production edits of an existing cable', async () => {
    const user = userEvent.setup();
    connectedPorts('production');
    await user.click(screen.getByLabelText('Change wiring'));
    expect(screen.getByText('V-001 is protected in Production.')).toBeTruthy();
    expect(screen.queryByLabelText('Search ports')).toBeNull();
    expect(screen.queryByText('Clear connection')).toBeNull();
  });

  it('shows both existing links, retirement and freed port details before applying a reroute', async () => {
    const user = userEvent.setup();
    const { project, connectPorts } = connectedPorts('upgrade');
    await user.click(screen.getByLabelText('Change wiring'));
    await user.type(screen.getByLabelText('Search ports'), 'IN-002');
    await user.click(await screen.findByText('IN-002'));
    const apply = (await screen.findByRole('button', { name: 'Apply change' })) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    expect(screen.getByRole('radio', { name: 'Keep V-001' })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Use new cable' }));
    expect(screen.getByText('Permanently retire V-001, V-002')).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Keep V-002' }));
    expect(screen.getByText('Permanently retire V-001')).toBeTruthy();
    expect(screen.getByText(/OUT-002 · New planned cable/)).toBeTruthy();
    expect(connectPorts).not.toHaveBeenCalled();
    await user.click(apply);
    expect(connectPorts).toHaveBeenCalledWith(
      expect.objectContaining({
        reroute: {
          expectedProject: project,
          keepCableId: project.cables[1].id,
          expectedCableIds: project.cables.slice(0, 2).map((c) => c.id),
        },
      }),
    );
  });

  it('supports canceling a destructive Upgrade disconnect', async () => {
    const user = userEvent.setup();
    const { disconnectPort } = connectedPorts('upgrade');
    await user.click(screen.getByLabelText('Change wiring'));
    await user.click(screen.getByText('Clear connection'));
    expect(await screen.findByText('Permanently retire V-001')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(disconnectPort).not.toHaveBeenCalled();
  });
});
