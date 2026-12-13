import type { Cable, Endpoint, ProjectRoot } from '../../domain/types';
import { describePhysicalConnector } from '../../domain/connectorTopology';

export const EMPTY_CABLE_CELL = 'N/C';

export interface CableTableRow {
  id: string;
  cableNumber: string;
  cableType: string;
  sideALabel: string;
  sideBLabel: string;
  locationA: string;
  locationB: string;
  connectorA: string;
  connectorB: string;
  status: Cable['status'];
}

interface ResolvedEndpoint {
  label: string;
  location: string;
  connector: string;
}

export function buildCableTableRows(project: ProjectRoot): CableTableRow[] {
  // Planning can reassign numbers without changing the creation order of cable records.
  const prefixes = [...new Set(project.cables.map((cable) => cable.prefix))];
  const order = new Map(prefixes.map((prefix, index) => [prefix, index]));
  const cables = [...project.cables].sort(
    (a, b) => order.get(a.prefix)! - order.get(b.prefix)! || a.index - b.index,
  );
  return cables.map((cable) => {
    const sideA = resolveEndpoint(project, cable.sideAEndpoint);
    const sideB = resolveEndpoint(project, cable.sideBEndpoint);

    return {
      id: cable.id,
      cableNumber: cable.number,
      cableType:
        project.settings.cableTypes.find((item) => item.id === cable.cableTypeId)?.name ??
        'Missing cable type',
      sideALabel: sideA.label,
      sideBLabel: sideB.label,
      locationA: sideA.location,
      locationB: sideB.location,
      connectorA: sideA.connector,
      connectorB: sideB.connector,
      status: cable.status,
    };
  });
}

function resolveEndpoint(project: ProjectRoot, endpoint: Endpoint): ResolvedEndpoint {
  if ((endpoint.type !== 'device_port' && endpoint.type !== 'tb_port') || !endpoint.id) {
    return emptyEndpoint();
  }

  const port = project.ports.find((candidate) => candidate.id === endpoint.id);

  if (!port) {
    return emptyEndpoint();
  }

  const device = project.devices.find((candidate) => candidate.id === port.deviceId);
  const locationId =
    device?.locationId ??
    (device?.rackId ? (project.racks.find((rack) => rack.id === device.rackId)?.locationId ?? null) : null);
  const location = locationId ? project.locations.find((candidate) => candidate.id === locationId) : null;
  const connector = project.settings.connectorTypes.find(
    (connectorType) => connectorType.id === port.connectorTypeId,
  );

  return {
    label: endpoint.label || port.label || EMPTY_CABLE_CELL,
    location: location?.name ?? EMPTY_CABLE_CELL,
    connector: connector ? describePhysicalConnector(project.settings, port) : EMPTY_CABLE_CELL,
  };
}

function emptyEndpoint(): ResolvedEndpoint {
  return {
    label: EMPTY_CABLE_CELL,
    location: EMPTY_CABLE_CELL,
    connector: EMPTY_CABLE_CELL,
  };
}
