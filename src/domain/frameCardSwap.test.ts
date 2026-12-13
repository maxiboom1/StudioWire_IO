import { describe, expect, it } from 'vitest';
import { basicProject as sampleProject } from '../test/basicProject';
import { createDevice } from './projectFactory';
import { connectPorts } from './connections';
import { getFrameSwapError, swapFrameCards } from './frameCardSwap';
import { assignFrameCard } from './frameOperations';
import { projectReducer } from '../state/projectReducer';

function fixture() {
  let project = structuredClone(sampleProject);
  const connection = connectPorts(project, {
    fromPortId: project.ports.find((port) => port.direction === 'output')!.id,
    toPortId: project.ports.find((port) => port.direction === 'input')!.id,
  });
  if (!connection.ok) throw new Error(connection.error);
  project = connection.project;
  const source = project.devices[0];
  const target = project.devices[1];
  const family = project.settings.frameTypes[0].id;
  const frame = createDevice({
    id: 'swap-frame',
    name: 'Swap Frame',
    kind: 'frame',
    frameTypeId: family,
    slotCount: 10,
    categoryId: source.categoryId,
    locationId: source.locationId,
  });
  Object.assign(source, {
    equipmentType: 'frame_card',
    frameTypeId: family,
    slotSpan: 2,
    slotCount: null,
    mountType: 'frame',
    frameId: frame.id,
    frameStartSlot: 1,
    rackId: null,
    rackBottomRu: null,
    rackSizeRu: null,
  });
  Object.assign(target, {
    equipmentType: 'frame_card',
    frameTypeId: family,
    slotSpan: 4,
    slotCount: null,
    mountType: 'frame',
    frameId: frame.id,
    frameStartSlot: 5,
    rackId: null,
    rackBottomRu: null,
    rackSizeRu: null,
    locationId: source.locationId,
    subLocationId: source.subLocationId,
  });
  project.devices.push(frame);
  const input = { frameId: frame.id, sourceCardId: source.id, targetCardId: target.id };
  return { project, source, target, frame, input };
}

describe('atomic frame card swaps', () => {
  it('protects installed positions in Production for previews and direct swaps', () => {
    const { project, input } = fixture();
    project.project.mode = 'production';
    expect(getFrameSwapError(project, input)).toContain('Start Upgrade');
    expect(swapFrameCards(project, input).ok).toBe(false);
    project.project.mode = 'upgrade';
    expect(swapFrameCards(project, input).ok).toBe(true);
  });

  it('exchanges original starts for unequal spans and preserves connected topology and Views', () => {
    const { project, source, target, input } = fixture();
    const before = JSON.stringify(project);
    const result = swapFrameCards(project, input);
    if (!result.ok) throw new Error(result.error);
    expect(result.project.devices.find((card) => card.id === source.id)).toMatchObject({
      frameStartSlot: 5,
      slotSpan: 2,
    });
    expect(result.project.devices.find((card) => card.id === target.id)).toMatchObject({
      frameStartSlot: 1,
      slotSpan: 4,
    });
    expect(result.project.cables.some((cable) => cable.status === 'connected')).toBe(true);
    for (const key of ['cables', 'ports', 'portGroups', 'numberingLedgers', 'views'] as const) {
      expect(result.project[key]).toBe(project[key]);
    }
    expect(JSON.stringify(project)).toBe(before);
    expect(assignFrameCard(project, { cardId: source.id, frameId: input.frameId, startSlot: 5 }).ok).toBe(
      false,
    );
  });

  it('commits both placements in one reducer transaction', () => {
    const { project, input, source, target } = fixture();
    const result = projectReducer(
      { project, statusMessage: '', importError: null },
      { type: 'SWAP_FRAME_CARDS', payload: input },
    );
    expect(result.project.devices.find((card) => card.id === source.id)?.frameStartSlot).toBe(5);
    expect(result.project.devices.find((card) => card.id === target.id)?.frameStartSlot).toBe(1);
    expect(result.project.changeLog).toHaveLength(project.changeLog.length + 1);
    expect(result.project.cables).toBe(project.cables);
  });

  it('rejects final-span collisions between the swapped cards and third-card collisions atomically', () => {
    const { project, source, target, frame, input } = fixture();
    target.frameStartSlot = 3; // Source 1–2 / target 3–6 => final target 1–4 overlaps source 3–4.
    expect(getFrameSwapError(project, input)).toContain('occupied');
    const before = JSON.stringify(project);
    expect(swapFrameCards(project, input).ok).toBe(false);
    expect(JSON.stringify(project)).toBe(before);
    source.frameStartSlot = 5;
    target.frameStartSlot = 1;
    project.devices.push({ ...source, id: 'third', name: 'Third', frameStartSlot: 7, slotSpan: 1 });
    // Target's four slots would move to 5–8 and hit the third card.
    expect(getFrameSwapError(project, { ...input, frameId: frame.id })).toContain('occupied');
    const state = { project, statusMessage: '', importError: null };
    expect(projectReducer(state, { type: 'SWAP_FRAME_CARDS', payload: input }).project).toBe(project);
  });

  it('rejects out-of-bounds results, family mismatch, foreign frames, missing cards and self swaps', () => {
    const { project, source, target, input } = fixture();
    source.frameStartSlot = 9;
    expect(getFrameSwapError(project, input)).toContain('does not fit');
    source.frameStartSlot = 1;
    target.frameTypeId = project.settings.frameTypes[1].id;
    expect(getFrameSwapError(project, input)).toContain('types must match');
    target.frameTypeId = source.frameTypeId;
    target.frameId = 'foreign';
    expect(getFrameSwapError(project, input)).toContain('same frame');
    expect(getFrameSwapError(project, { ...input, targetCardId: 'missing' })).toContain(
      'different installed',
    );
    expect(getFrameSwapError(project, { ...input, targetCardId: source.id })).toContain(
      'different installed',
    );
  });
});
