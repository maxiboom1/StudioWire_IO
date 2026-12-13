// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeviceInProject } from '../../state/projectDeviceCommands';
import { createInitialDeviceDraft } from './addDeviceDraft';
import { sampleProject } from '../../domain/sampleProject';
import { getNextSuggestedForPrefix } from '../../domain/cableNumbers';
import { buildDevicePresentationModel } from './devicePresentationModel';
import { DeviceDiagram } from './DeviceDiagram';
import type { PortDirection } from '../../domain/types';

afterEach(cleanup);

function createFixture(channelDirections: PortDirection[]) {
  const project = structuredClone(sampleProject);
  const result = createDeviceInProject(project, {
    device: {
      ...createInitialDeviceDraft(project, null),
      id: 'grouped-display-test',
      name: 'Grouped display',
      code: 'GD',
      categoryId: 'category-audio',
    },
    portGroups: [
      {
        name: 'AUDIO OUT',
        direction: 'mixed',
        categoryId: 'category-audio',
        connectorTypeId: 'connector-db25',
        connectorCount: channelDirections.length / 8,
        count: channelDirections.length,
        channelDirections,
        portLabelPattern: 'AUDIO OUT-{000}',
        cablePrefix: 'A',
        firstCableNumber: getNextSuggestedForPrefix(project, 'A', channelDirections.length),
        createPlannedCables: true,
      },
    ],
  });
  if (!result.ok) throw new Error(result.error);
  return {
    project: result.project,
    device: result.project.devices.find((device) => device.id === 'grouped-display-test')!,
  };
}

describe('grouped physical connector presentation', () => {
  it('renders a real catalog icon and one body range per connector while retaining each View anchor and cable number', () => {
    const { project, device } = createFixture(Array(16).fill('output'));
    const before = structuredClone(project);
    const model = buildDevicePresentationModel(project, device);
    expect(model.connectorGroups.right.map((group) => [group.label, group.rangeLabel])).toEqual([
      ['DB25 #1', 'AUDIO OUT 1–8'],
      ['DB25 #2', 'AUDIO OUT 1–8'],
    ]);
    const { container } = render(
      <DeviceDiagram
        project={project}
        device={device}
        readOnly
        variant="view"
        viewLineAnchors={{ placementId: 'placement-test', coveredPortIds: new Set(), onSelect: vi.fn() }}
      />,
    );
    expect(screen.getAllByText('AUDIO OUT 1–8')).toHaveLength(2);
    expect(
      screen
        .getByRole('img', { name: 'DB25 #1 shared physical connector' })
        .classList.contains('connector-icon-db25'),
    ).toBe(true);
    expect(
      screen
        .getByRole('img', { name: 'DB25 #2 shared physical connector' })
        .classList.contains('connector-icon-db25'),
    ).toBe(true);
    expect(container.querySelectorAll('.multi-channel-ordinal')).toHaveLength(0);
    expect(container.querySelectorAll('.grouped-connector-fanout text')).toHaveLength(0);
    expect(container.querySelector('.grouped-connector-fanout title')?.textContent).toBe(
      'DB25 #1 · shared physical connector',
    );
    expect(screen.getByRole('img', { name: 'DB25 #1 shared physical connector' }).getAttribute('title')).toBe(
      'DB25 #1 shared physical connector',
    );
    expect(
      [...container.querySelectorAll('.device-body .device-port-label')].every(
        (label) => label.textContent === '',
      ),
    ).toBe(true);
    const ports = project.ports.filter((port) => port.deviceId === device.id);
    expect(
      [...container.querySelectorAll('[data-view-line-endpoint-id]')].map((anchor) =>
        anchor.getAttribute('data-view-line-endpoint-id'),
      ),
    ).toEqual(ports.map((port) => port.id));
    expect(container.querySelectorAll('.device-cable-number-primary')).toHaveLength(16);
    expect(model.rows).toHaveLength(16);
    expect(project).toEqual(before);
  });

  it('labels actual mixed-direction subsets independently on each side without implying absent channels', () => {
    const { project, device } = createFixture([
      'input',
      'output',
      'input',
      'output',
      'bidirectional',
      'input',
      'output',
      'bidirectional',
      ...Array(8).fill('output'),
    ]);
    const model = buildDevicePresentationModel(project, device);
    expect(model.connectorGroups.left.map((group) => group.rangeLabel)).toEqual(['AUDIO OUT 1, 3, 6']);
    expect(model.connectorGroups.right.map((group) => group.rangeLabel)).toEqual([
      'AUDIO OUT 2, 4–5, 7–8',
      'AUDIO OUT 1–8',
    ]);
    const { container } = render(<DeviceDiagram project={project} device={device} readOnly />);
    expect(screen.getAllByRole('img', { name: 'DB25 #1 shared physical connector' })).toHaveLength(2);
    expect(container.querySelectorAll('[data-physical-connector-label]')).toHaveLength(3);
    expect(container.querySelectorAll('.device-cable-number-primary')).toHaveLength(16);
  });

  it('retains the individual body labels and icons for ordinary single-channel interfaces', () => {
    const initial = structuredClone(sampleProject);
    const added = createDeviceInProject(initial, {
      device: {
        ...createInitialDeviceDraft(initial, null),
        id: 'plain-display-test',
        name: 'Plain display',
        code: 'PD',
      },
      portGroups: [
        {
          name: 'PLAIN',
          direction: 'output',
          categoryId: 'category-video',
          connectorTypeId: 'connector-bnc',
          count: 2,
          portLabelPattern: 'PLAIN-{0}',
          cablePrefix: 'V',
          firstCableNumber: null,
          createPlannedCables: false,
        },
      ],
    });
    if (!added.ok) throw new Error(added.error);
    const project = added.project;
    const device = project.devices.find((device) => device.id === 'plain-display-test')!;
    const model = buildDevicePresentationModel(project, device);
    const { container } = render(<DeviceDiagram project={project} device={device} readOnly />);
    expect(container.querySelectorAll('.grouped-device-body-label')).toHaveLength(0);
    expect(container.querySelectorAll('.device-port-anchor')).toHaveLength(
      model.rows.filter((row) => row.right).length + model.rows.filter((row) => row.left).length,
    );
    expect(
      [...container.querySelectorAll('.device-port-label')].map((label) => label.textContent).filter(Boolean),
    ).toEqual(model.rows.flatMap((row) => [row.left?.deviceLabel, row.right?.deviceLabel]).filter(Boolean));
  });
});
