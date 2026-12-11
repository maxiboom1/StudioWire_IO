// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelDirectionsEditor } from './ChannelDirectionsEditor';
import type { DevicePortGroupForm } from './addDeviceDraft';

afterEach(cleanup);

const group: DevicePortGroupForm = {
  localId: 'io',
  name: 'GPIO',
  direction: 'mixed',
  categoryId: 'category-control',
  connectorTypeId: 'custom-d15',
  count: 4,
  connectorCount: 2,
  channelDirections: ['input', 'output', 'input', 'output'],
  portLabelPattern: 'GPIO-{0}',
  cablePrefix: 'C',
  firstCableNumber: 1,
  createPlannedCables: true,
};

describe('channel direction editor', () => {
  it('identifies each connector/channel and edits one direction without affecting siblings', () => {
    const onChange = vi.fn();
    render(
      <ChannelDirectionsEditor group={group} channelsPerConnector={2} locked={false} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText('4 channels · 4 planned cables · Channel directions'));
    fireEvent.change(screen.getByLabelText('GPIO connector 2 channel 1 direction'), {
      target: { value: 'bidirectional' },
    });
    expect(onChange).toHaveBeenCalledWith(['input', 'output', 'bidirectional', 'output']);
    expect(screen.getAllByRole('combobox')).toHaveLength(4);
  });

  it('keeps existing interface directions visible and locked', () => {
    render(<ChannelDirectionsEditor group={group} channelsPerConnector={2} locked onChange={vi.fn()} />);
    fireEvent.click(screen.getByText('4 channels · 4 planned cables · Channel directions'));
    expect(screen.getAllByRole('combobox').every((element) => (element as HTMLSelectElement).disabled)).toBe(
      true,
    );
  });
});
