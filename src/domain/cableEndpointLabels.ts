import type { Cable, Endpoint } from './types';

export function relabelCableEndpoints(cable: Cable, portLabelsById: Map<string, string>): Cable {
  const sideAEndpoint = relabelEndpoint(cable.sideAEndpoint, portLabelsById);
  const sideBEndpoint = relabelEndpoint(cable.sideBEndpoint, portLabelsById);
  const sideALabelChanged = sideAEndpoint !== cable.sideAEndpoint;
  const sideBLabelChanged = sideBEndpoint !== cable.sideBEndpoint;

  if (!sideALabelChanged && !sideBLabelChanged) {
    return cable;
  }

  return {
    ...cable,
    sideAEndpoint,
    sideBEndpoint,
    labelTop:
      sideAEndpoint.type === 'device_port' || sideAEndpoint.type === 'tb_port'
        ? sideAEndpoint.label
        : cable.labelTop,
    labelMiddle: cable.number,
    labelBottom:
      sideBEndpoint.type === 'device_port' || sideBEndpoint.type === 'tb_port'
        ? sideBEndpoint.label
        : cable.labelBottom,
  };
}

function relabelEndpoint(endpoint: Endpoint, portLabelsById: Map<string, string>): Endpoint {
  if ((endpoint.type !== 'device_port' && endpoint.type !== 'tb_port') || !endpoint.id) {
    return endpoint;
  }

  const label = portLabelsById.get(endpoint.id);

  if (!label || label === endpoint.label) {
    return endpoint;
  }

  return {
    ...endpoint,
    label,
  };
}
