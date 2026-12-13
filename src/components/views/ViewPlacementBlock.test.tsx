/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { basicProject as sampleProject } from '../../test/basicProject';
import type { ProjectView, ViewPlacement } from '../../domain/types';
import type { ViewEditorController } from './useViewEditorController';
import { ViewPlacementBlock } from './ViewPlacementBlock';
import { getOrderedDevicePortColumns } from '../../domain/devicePortLayout';

afterEach(cleanup);

function view(placement: ViewPlacement): ProjectView {
  return {
    id: 'view-main',
    name: 'Main',
    description: '',
    pageSize: 'a3',
    orientation: 'portrait',
    placements: [placement],
    lines: [],
    annotations: [],
  };
}

function controller(
  project = structuredClone(sampleProject),
  overrides: Partial<ViewEditorController> = {},
): ViewEditorController {
  return {
    project,
    selectedPlacement: null,
    preview: null,
    dropPreview: null,
    notice: '',
    deviceScaleState: { kind: 'empty', scale: 1 },
    layoutScale: 1,
    focusRequest: 0,
    commitPlacement: vi.fn(),
    removePlacement: vi.fn(),
    changeDeviceScale: vi.fn(),
    selectPlacement: vi.fn(),
    beginGesture: vi.fn(),
    updateGesture: vi.fn(),
    finishGesture: vi.fn(),
    cancelGesture: vi.fn(),
    getReconnectEndpointRole: vi.fn(() => null),
    isReconnectTarget: vi.fn(() => false),
    handlePlacementKeyDown: vi.fn(),
    handlePageDragOver: vi.fn(),
    handlePageDrop: vi.fn(),
    clearDropPreview: vi.fn(),
    ...overrides,
  } as unknown as ViewEditorController;
}

describe('ViewPlacementBlock', () => {
  it('renders a detailed live device without connection editing controls', () => {
    const placement: ViewPlacement = {
      id: 'placement-device',
      sourceType: 'device',
      sourceId: 'device-router-1',
      xMm: 10,
      yMm: 10,
      scale: 1,
      labelOverride: 'Core Router',
    };
    const editor = controller();
    render(
      <ViewPlacementBlock
        controller={editor}
        placement={placement}
        project={editor.project}
        selected={false}
        view={view(placement)}
      />,
    );

    expect(screen.getByText('Core Router')).toBeTruthy();
    expect(screen.getByText('RTR1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Connect/ })).toBeNull();
    expect(document.querySelector('[data-canvas-draggable="true"]')).toBeNull();
    expect(document.querySelector('.device-diagram-view')).toBeTruthy();
    expect(document.querySelector('.device-diagram-view-frame')).toBeTruthy();
    const block = screen.getByRole('button', { name: 'Core Router placement' });
    expect(Number(block.style.getPropertyValue('--view-device-diagram-scale'))).toBeCloseTo(276 / 940);
    expect(block.style.height).toBe('82.80000000000001px');
    expect(document.querySelectorAll('.device-body-row')).toHaveLength(4);
    expect(document.querySelectorAll('.device-wire-row-output .device-cable-line').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.device-wire-row-output .device-port-anchor').length).toBeGreaterThan(
      0,
    );
    expect(document.querySelector('.view-device-rows')).toBeNull();
  });

  it('renders attached I/O Ranges as part of a uniformly scaled standard-device placement', () => {
    const handleLineAnchor = vi.fn();
    const editor = controller(structuredClone(sampleProject), {
      tool: 'line',
      handleLineAnchor,
    });
    const device = editor.project.devices.find((item) => item.id === 'device-multiviewer-1')!;
    const ports = getOrderedDevicePortColumns(editor.project, device).left;
    const placement: ViewPlacement = {
      id: 'placement-range',
      sourceType: 'device',
      sourceId: device.id,
      xMm: 10,
      yMm: 10,
      scale: 0.7,
      labelOverride: null,
    };
    const currentView = view(placement);
    currentView.annotations = [
      {
        id: 'range',
        kind: 'port_range',
        placementId: placement.id,
        side: 'left',
        startPortId: ports[0].id,
        endPortId: ports[2].id,
        label: 'CAMERAS',
      },
    ];
    render(
      <ViewPlacementBlock
        controller={editor}
        placement={placement}
        project={editor.project}
        selected={false}
        view={currentView}
      />,
    );
    expect(screen.getByRole('button', { name: 'CAMERAS' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use CAMERAS as View line anchor' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: `Use ${ports[0].label} as View line anchor` })).toBeNull();
    expect(screen.getByRole('button', { name: `Use ${ports[3].label} as View line anchor` })).toBeTruthy();
    expect(screen.getByRole('button', { name: /placement/ }).style.transform).toBe('scale(0.7)');
  });

  it('reuses row-end squares as Line buttons only for standard devices in Line mode', () => {
    const handleLineAnchor = vi.fn();
    const editor = controller(structuredClone(sampleProject), { tool: 'line', handleLineAnchor });
    const placement: ViewPlacement = {
      id: 'placement-device',
      sourceType: 'device',
      sourceId: 'device-router-1',
      xMm: 10,
      yMm: 10,
      scale: 1,
      labelOverride: null,
    };
    render(
      <ViewPlacementBlock
        controller={editor}
        placement={placement}
        project={editor.project}
        selected={false}
        view={view(placement)}
      />,
    );
    const anchor = screen.getByRole('button', { name: 'Use OUT-001 as View line anchor' });
    expect(anchor.classList.contains('device-cable-picker')).toBe(true);
    anchor.click();
    expect(handleLineAnchor).toHaveBeenCalledWith({
      kind: 'port',
      placementId: placement.id,
      portId: 'port-group-router-outputs-port-0001',
    });
  });

  it('reuses a selected line endpoint square as the reconnection drag handle', () => {
    const project = structuredClone(sampleProject);
    const currentView = structuredClone(project.views[0]);
    const placement = currentView.placements[0];
    const selectedLine = currentView.lines[0];
    const beginEndpointReconnect = vi.fn();
    const editor = controller(project, {
      selectedLine,
      beginEndpointReconnect,
      getReconnectEndpointRole: (endpoint) =>
        endpoint.kind === 'port' &&
        selectedLine.from.kind === 'port' &&
        endpoint.portId === selectedLine.from.portId
          ? 'from'
          : null,
    });
    render(
      <ViewPlacementBlock
        controller={editor}
        placement={placement}
        project={project}
        selected
        view={currentView}
      />,
    );
    const handle = screen.getByRole('button', { name: 'Use OUT-001 as View line anchor' });
    fireEvent.pointerDown(handle, { pointerId: 3 });
    expect(beginEndpointReconnect).toHaveBeenCalledWith(expect.anything(), selectedLine, 'from');
  });

  it('keeps a missing I/O Range selectable and removable through its warning', () => {
    const editor = controller();
    const placement: ViewPlacement = {
      id: 'placement-range',
      sourceType: 'device',
      sourceId: 'device-multiviewer-1',
      xMm: 10,
      yMm: 10,
      scale: 1,
      labelOverride: null,
    };
    const currentView = view(placement);
    currentView.annotations = [
      {
        id: 'range-missing',
        kind: 'port_range',
        placementId: placement.id,
        side: 'left',
        startPortId: 'missing-a',
        endPortId: 'missing-b',
        label: '',
      },
    ];
    render(
      <ViewPlacementBlock
        controller={editor}
        placement={placement}
        project={editor.project}
        selected={false}
        view={currentView}
      />,
    );
    expect(screen.getByRole('button', { name: /Missing I\/O Range/ })).toBeTruthy();
  });

  it('uses live read-only rack contents and a removable missing-source placeholder', () => {
    const project = structuredClone(sampleProject);
    const rackPlacement: ViewPlacement = {
      id: 'placement-rack',
      sourceType: 'rack',
      sourceId: 'rack-mcr-a',
      xMm: 10,
      yMm: 10,
      scale: 1,
      labelOverride: null,
    };
    const editor = controller(project);
    const { rerender } = render(
      <ViewPlacementBlock
        controller={editor}
        placement={rackPlacement}
        project={project}
        selected={false}
        view={view(rackPlacement)}
      />,
    );
    expect(screen.getByText('MCR Rack A')).toBeTruthy();
    const mountedDevice = screen.getByText('Router 1').closest('.rack-device-block');
    expect(mountedDevice).toBeTruthy();
    expect(mountedDevice?.querySelector('span')).toBeNull();
    expect(document.querySelector('[draggable="true"]')).toBeNull();

    const missing = { ...rackPlacement, id: 'placement-missing', sourceId: 'rack-missing' };
    rerender(
      <ViewPlacementBlock
        controller={editor}
        placement={missing}
        project={project}
        selected
        view={view(missing)}
      />,
    );
    expect(screen.getAllByText('Missing rack')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Resize Missing rack placement/ })).toBeNull();
  });
});
