/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { basicProject as sampleProject } from '../../test/basicProject';
import { createEngineeringSampleProject } from '../../domain/engineeringSampleProject';
import { editDeviceInProject } from '../../state/projectDeviceEdits';
import type { ProjectRoot } from '../../domain/types';
import type { EditDeviceInput, ProjectContextValue } from '../../state/projectContextTypes';
import { noopViewCommands } from '../../test/projectContextStubs';
import { ConfirmationProvider } from '../common/ConfirmationDialog';
import { EditDeviceModal } from './EditDeviceModal';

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

function createContext(project: ProjectRoot, editDevice = vi.fn()): ProjectContextValue {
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
    editDevice,
    deleteDevice: vi.fn(),
    editTerminalBlock: vi.fn(),
    deleteTerminalBlock: vi.fn(),
  };
}

function renderWithConfirmation(ui: ReactElement) {
  return render(<ConfirmationProvider>{ui}</ConfirmationProvider>);
}

afterEach(() => {
  cleanup();
  contextHarness.current = null;
  vi.clearAllMocks();
});

describe('EditDeviceModal', () => {
  it('allows existing interface edits and interleaving new interfaces in Planning', async () => {
    const project = structuredClone(sampleProject);
    project.subLocations = [
      {
        id: 'sub-location-mcr-racks',
        locationId: 'location-machine-room',
        name: 'MCR Racks',
        description: '',
      },
      {
        id: 'sub-location-front-table',
        locationId: 'location-control-room',
        name: 'Front Table',
        description: '',
      },
    ];
    const device = project.devices.find((candidate) => candidate.id === 'device-router-1');
    const editDevice = vi.fn();
    const onSaved = vi.fn();

    if (!device) {
      throw new Error('Expected sample router');
    }
    const routerGroup = project.portGroups.find((group) => group.id === 'port-group-router-outputs');

    if (!routerGroup) {
      throw new Error('Expected sample router group');
    }

    routerGroup.colorOverride = '#123456';

    contextHarness.current = createContext(project, editDevice);
    renderWithConfirmation(<EditDeviceModal device={device} onClose={vi.fn()} onSaved={onSaved} />);

    expect(screen.getByRole('combobox', { name: 'Folder' }).textContent).toContain('No folder');
    expect(screen.getByLabelText(/Device Name/)).toBeTruthy();
    expect(screen.getByLabelText(/Device sub-name/)).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Mount height (RU)' }).textContent).toContain('2 RU');
    expect(screen.queryByLabelText('Label Prefix')).toBeNull();
    expect(screen.queryByLabelText('Role')).toBeNull();
    expect(screen.queryByLabelText('Notes')).toBeNull();
    expect(screen.queryByLabelText('Rack Height')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'I/O' }));
    expect(screen.queryByRole('heading', { name: 'I/O Interfaces' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'New I/O Interfaces' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand OUT' })).toBeTruthy();
    expect(screen.queryByLabelText('I/O Name')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand OUT' }));

    const existingCount = screen.getByLabelText('Count') as HTMLInputElement;
    expect(existingCount.value).toBe('4');
    expect(existingCount.readOnly).toBe(false);
    fireEvent.change(existingCount, { target: { value: '6' } });
    expect(screen.getByText(/Cable allocation changes/)).toBeTruthy();
    expect(
      (document.querySelector('#port-group-direction-port-group-router-outputs') as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(screen.getByRole('button', { name: /Remove OUT/ })).toBeTruthy();

    fireEvent.change(
      screen.getByLabelText('I/O Name', { selector: '#port-group-name-port-group-router-outputs' }),
      { target: { value: 'PROGRAM' } },
    );
    fireEvent.change(
      screen.getByLabelText('Cable Label Pattern', {
        selector: '#port-group-pattern-port-group-router-outputs',
      }),
      { target: { value: '{DEVICE}-PROGRAM-{000}' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear override' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add I/O Interface' }));
    expect(screen.getByRole('button', { name: 'Expand PORTS' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Expand PORTS' }));
    fireEvent.change(screen.getAllByLabelText('I/O Name').at(-1) as HTMLInputElement, {
      target: { value: 'MGMT' },
    });
    expect(screen.queryByRole('button', { name: /Move MGMT/ })).toBeNull();

    const dataTransfer = {
      effectAllowed: '',
      setData: vi.fn(),
    };
    const existingCard = screen.getByText('PROGRAM').closest('.port-group-editor');
    const newCard = screen.getByText('MGMT').closest('.port-group-editor');

    if (!existingCard || !newCard) {
      throw new Error('Expected interface cards');
    }

    const newDragHandle = newCard.querySelector('[data-ui="interface-drag-handle"]');

    if (!(newDragHandle instanceof HTMLElement)) {
      throw new Error('Expected interface drag handle');
    }

    expect((newCard as HTMLElement).draggable).toBe(false);
    expect(newDragHandle.draggable).toBe(true);

    fireEvent.dragStart(newDragHandle, { dataTransfer });
    fireEvent.drop(existingCard, { dataTransfer });
    fireEvent.click(screen.getByRole('button', { name: 'Save Device' }));

    expect(editDevice).toHaveBeenCalledTimes(1);
    const payload = editDevice.mock.calls[0][0] as EditDeviceInput;

    expect(payload.deviceId).toBe('device-router-1');
    expect(payload.deviceUpdates.role).toBe(device.role);
    expect(payload.deviceUpdates.notes).toBe('');
    expect(payload.existingPortGroups).toEqual([
      {
        id: 'port-group-router-outputs',
        name: 'PROGRAM',
        topology: expect.objectContaining({ count: 6 }),
        portLabelPattern: '{DEVICE}-PROGRAM-{000}',
        devicePortLabelPattern: null,
        devicePortLabels: null,
        colorOverride: null,
      },
    ]);
    expect(payload.newPortGroups).toHaveLength(1);
    expect(payload.newPortGroups[0]).toMatchObject({
      name: 'MGMT',
      direction: 'bidirectional',
      count: 1,
      createPlannedCables: true,
    });
    expect(payload.portGroupOrder).toEqual([
      { kind: 'new', localId: payload.newPortGroups[0].localId },
      { kind: 'existing', id: 'port-group-router-outputs' },
    ]);
    expect(onSaved).toHaveBeenCalledWith('device-router-1');
  }, 10000);
  it('locks existing wiring in Production while permitting an appended interface', () => {
    const project = createEngineeringSampleProject();
    project.project.mode = 'production';
    const mtx = project.devices.find((d) => d.id === 'demo-mtx')!;
    Object.assign(mtx, {
      name: 'Main Room MTX',
      code: 'MTX A',
      role: 'Source router',
      notes: 'Keep these notes.',
    });
    const input = project.portGroups.findIndex((g) => g.deviceId === mtx.id);
    project.portGroups[input] = Object.fromEntries(
      Object.entries(project.portGroups[input]).reverse(),
    ) as (typeof project.portGroups)[number];
    const editDevice = vi.fn();
    contextHarness.current = createContext(project, editDevice);
    renderWithConfirmation(<EditDeviceModal device={mtx} onClose={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'I/O' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand OUT' }));
    expect((screen.getByLabelText('Count') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText('I/O Name') as HTMLInputElement).readOnly).toBe(true);
    expect(screen.queryByRole('button', { name: 'Remove OUT' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add I/O Interface' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Device' }));
    expect(editDevice).toHaveBeenCalledTimes(1);
    const command = editDevice.mock.calls[0][0] as EditDeviceInput;
    expect(command.newPortGroups).toHaveLength(1);
    const result = editDeviceInProject(project, command, mtx.updatedAt);
    if (!result.ok) throw new Error(result.error);
    const edited = result.project;
    expect(edited.devices.find((d) => d.id === mtx.id)).toEqual(mtx);
    expect(edited.portGroups.filter((g) => g.deviceId === mtx.id)).toHaveLength(3);
    expect(edited.cables.slice(0, project.cables.length).map((c) => [c.id, c.number])).toEqual(
      project.cables.map((c) => [c.id, c.number]),
    );
    const [first, second, last] = command.portGroupOrder!;
    expect(
      editDeviceInProject(project, { ...command, portGroupOrder: [second, first, last] }, mtx.updatedAt).ok,
    ).toBe(false);
    expect(editDeviceInProject(edited, command, mtx.updatedAt).ok).toBe(false);
  });

  it('confirms lost View anchors before deleting an interface and respects cancellation', async () => {
    const project = structuredClone(sampleProject);
    const editDevice = vi.fn();
    contextHarness.current = createContext(project, editDevice);
    renderWithConfirmation(
      <EditDeviceModal device={project.devices[0]} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'I/O' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove OUT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Device' }));
    expect(await screen.findByText('Apply I/O changes?')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' }).at(-1)!);
    expect(editDevice).not.toHaveBeenCalled();
  });
});
