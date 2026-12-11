import { summarizeChannelDirections } from '../connectorTopology';
import type { ProjectRoot, ValidationIssue } from '../types';
import type { ValidationIssueBuilder } from './shared';

export function validateConnectorTopology(
  project: ProjectRoot,
  issue: ValidationIssueBuilder,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const connector of project.settings.connectorTypes) {
    if (
      !Number.isSafeInteger(connector.channelCount) ||
      (connector.mode === 'single'
        ? connector.channelCount !== 1
        : connector.mode !== 'multi' || connector.channelCount < 2)
    ) {
      issues.push(
        issue(
          'error',
          'connector-channel-count-invalid',
          'Single-channel connectors require one channel; multi-channel connectors require at least two.',
          'connectorType',
          connector.id,
        ),
      );
    }
  }
  for (const group of project.portGroups) {
    const connector = project.settings.connectorTypes.find((item) => item.id === group.connectorTypeId);
    if (!connector) continue;
    const ports = project.ports
      .filter((port) => port.portGroupId === group.id)
      .sort((a, b) => a.index - b.index);
    const channels = connector.mode === 'multi' ? connector.channelCount : 1;
    if (
      !Number.isSafeInteger(group.connectorCount) ||
      group.connectorCount < 1 ||
      group.count !== group.connectorCount * channels ||
      ports.length !== group.count
    ) {
      issues.push(
        issue(
          'error',
          'connector-topology-count-mismatch',
          'I/O channel count must equal connector quantity × channels per connector.',
          'portGroup',
          group.id,
        ),
      );
    }
    if (summarizeChannelDirections(ports.map((port) => port.direction)) !== group.direction) {
      issues.push(
        issue(
          'error',
          'connector-direction-summary-mismatch',
          'I/O direction must summarize its channel directions.',
          'portGroup',
          group.id,
        ),
      );
    }
    const device = project.devices.find((item) => item.id === group.deviceId);
    if (device?.kind === 'terminal_block' && connector.mode === 'multi') {
      issues.push(
        issue(
          'error',
          'terminal-block-multi-connector',
          'Terminal blocks currently support single-channel connectors only.',
          'portGroup',
          group.id,
        ),
      );
    }
    ports.forEach((port, offset) => {
      if (
        port.index !== offset + 1 ||
        port.connectorIndex !== Math.floor(offset / channels) + 1 ||
        port.channelIndex !== (offset % channels) + 1 ||
        port.connectorTypeId !== group.connectorTypeId ||
        port.categoryId !== group.categoryId
      ) {
        issues.push(
          issue(
            'error',
            'connector-channel-membership-invalid',
            'Channel ordinal, physical connector and category must match its parent I/O.',
            'port',
            port.id,
          ),
        );
      }
      if (
        device?.kind !== 'terminal_block' &&
        !['input', 'output', 'bidirectional'].includes(port.direction)
      ) {
        issues.push(
          issue(
            'error',
            'device-invalid-channel-direction',
            'Device channels must be input, output or bidirectional.',
            'port',
            port.id,
          ),
        );
      }
    });
  }
  return issues;
}
