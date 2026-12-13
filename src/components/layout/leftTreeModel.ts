import type { Device, ProjectRoot, ProjectView, Rack, Location, SubLocation } from '../../domain/types';
import { formatViewPageMeta } from '../views/viewUiModel';

export type NavigatorTreeItem =
  | { type: 'rack'; id: string; rack: Rack; label: string; meta: string }
  | NavigatorDeviceTreeItem;

export interface NavigatorDeviceTreeItem {
  type: 'device';
  id: string;
  device: Device;
  label: string;
  meta: string;
  frameBranch?: { key: string; cards: NavigatorDeviceTreeItem[] };
}

export interface SubLocationTreeBranchModel {
  subLocation: SubLocation;
  key: string;
  items: NavigatorTreeItem[];
  count: number;
}

export interface LocationTreeBranchModel {
  location: Location;
  key: string;
  subLocations: SubLocationTreeBranchModel[];
  items: NavigatorTreeItem[];
  count: number;
}

export interface LeftTreeModel {
  locations: LocationTreeBranchModel[];
  views: ViewTreeItemModel[];
  isNavigatorEmpty: boolean;
}

export interface ViewTreeItemModel {
  view: ProjectView;
  label: string;
  meta: string;
}

export function buildLeftTreeModel(project: ProjectRoot): LeftTreeModel {
  const visibleFrames = new Set(
    project.devices
      .filter(
        (device) =>
          device.kind === 'frame' &&
          project.locations.some((location) => location.id === device.locationId) &&
          (device.subLocationId === null ||
            project.subLocations.some(
              (folder) => folder.id === device.subLocationId && folder.locationId === device.locationId,
            )),
      )
      .map((frame) => frame.id),
  );
  const frameCards = new Map<string, Device[]>();
  for (const device of project.devices) {
    if (
      device.kind !== 'device' ||
      device.equipmentType !== 'frame_card' ||
      !device.frameId ||
      !visibleFrames.has(device.frameId)
    )
      continue;
    const cards = frameCards.get(device.frameId) ?? [];
    cards.push(device);
    frameCards.set(device.frameId, cards);
  }
  for (const cards of frameCards.values())
    cards.sort(
      (left, right) =>
        (left.frameStartSlot ?? Infinity) - (right.frameStartSlot ?? Infinity) ||
        left.name.localeCompare(right.name, undefined, { sensitivity: 'base', numeric: true }) ||
        left.id.localeCompare(right.id),
    );
  const nestedCardIds = new Set([...frameCards.values()].flatMap((cards) => cards.map((card) => card.id)));
  const locationBranches = project.locations.map((location) => {
    const locationRacks = project.racks.filter((rack) => rack.locationId === location.id);
    const locationDevices = project.devices.filter(
      (device) => device.locationId === location.id && !nestedCardIds.has(device.id),
    );
    const subLocations = project.subLocations
      .filter((subLocation) => subLocation.locationId === location.id)
      .map((subLocation) => {
        const items = buildNavigatorItems(
          locationRacks.filter((rack) => rack.subLocationId === subLocation.id),
          locationDevices.filter((device) => device.subLocationId === subLocation.id),
          frameCards,
        );

        return {
          subLocation,
          key: getSubLocationKey(location.id, subLocation.id),
          items,
          count: countNavigatorItems(items),
        };
      });
    const items = buildNavigatorItems(
      locationRacks.filter((rack) => rack.subLocationId === null),
      locationDevices.filter((device) => device.subLocationId === null),
      frameCards,
    );
    const subLocationCount = subLocations.reduce((sum, subLocation) => sum + subLocation.count, 0);

    return {
      location,
      key: getLocationKey(location.id),
      subLocations,
      items,
      count: countNavigatorItems(items) + subLocationCount,
    };
  });

  return {
    locations: locationBranches,
    views: project.views.map((view) => ({ view, label: view.name, meta: formatViewPageMeta(view) })),
    isNavigatorEmpty: locationBranches.length === 0,
  };
}

export function getSubLocationKey(locationId: string, subLocationId: string): string {
  return `location:${locationId}:folder:${subLocationId}`;
}

export function getLocationKey(locationId: string): string {
  return `location:${locationId}`;
}

export function getFrameKey(frameId: string): string {
  return `frame:${frameId}`;
}

function countNavigatorItems(items: NavigatorTreeItem[]): number {
  return items.reduce(
    (count, item) => count + 1 + (item.type === 'device' ? (item.frameBranch?.cards.length ?? 0) : 0),
    0,
  );
}

export function getDeviceTreeTitle(device: Device): string {
  if (device.equipmentType === 'frame_card') return 'Assign this card from a compatible frame slot';
  return device.rackSizeRu && device.rackSizeRu > 0
    ? 'Drag to a visible rack to assign or move'
    : 'Set rack size before assigning to a rack';
}

export function getDeviceTreeMeta(device: Device): string {
  if (device.kind === 'frame') return `${device.slotCount} slots`;
  if (device.equipmentType === 'frame_card')
    return device.frameStartSlot ? `Slot ${device.frameStartSlot}` : 'Unassigned';
  return device.kind === 'terminal_block' ? 'TB' : device.labelPrefix || device.role || 'Device';
}

export function buildNavigatorItems(
  racks: Rack[],
  devices: Device[],
  frameCards: ReadonlyMap<string, Device[]> = new Map(),
): NavigatorTreeItem[] {
  return [
    ...racks.map(
      (rack): NavigatorTreeItem => ({
        type: 'rack',
        id: rack.id,
        rack,
        label: rack.name,
        meta: `${rack.heightRu} RU`,
      }),
    ),
    ...devices.map(
      (device): NavigatorTreeItem => ({
        type: 'device',
        id: device.id,
        device,
        label: device.name,
        meta: getDeviceTreeMeta(device),
        ...(device.kind === 'frame'
          ? {
              frameBranch: {
                key: getFrameKey(device.id),
                cards: (frameCards.get(device.id) ?? []).map((card) => ({
                  type: 'device' as const,
                  id: card.id,
                  device: card,
                  label: card.name,
                  meta: getDeviceTreeMeta(card),
                })),
              },
            }
          : {}),
      }),
    ),
  ];
}
