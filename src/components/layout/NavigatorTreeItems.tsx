import { Cable, ChevronDown, ChevronRight, Folder, HardDrive, Server } from 'lucide-react';
import { clearDeviceDragData, writeDeviceDragData, writeNavigatorDragData } from '../common/deviceDrag';
import { isSelected, type SelectedObjectType, type SelectionState } from '../common/selection';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible';
import { SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem } from '../ui/sidebar';
import { getDeviceTreeTitle, type NavigatorTreeItem } from './leftTreeModel';
import { ActionContextMenu, type ContextAction } from './NavigatorActionMenu';

interface NavigatorItemListProps {
  items: NavigatorTreeItem[];
  locked: boolean;
  upgradeAction: ContextAction | null;
  selection: SelectionState;
  isBranchOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
  onEditDevice: (deviceId: string) => void;
  onCloneDevice: (deviceId: string) => void;
  onEditTerminalBlock: (deviceId: string) => void;
  onExportDeviceTemplate: (deviceId: string) => void;
  onSelectObject: (type: SelectedObjectType, id: string) => void;
}

export function NavigatorItemList({ items, ...props }: NavigatorItemListProps) {
  return (
    <>
      {items.map((item) => (
        <NavigatorItem key={`${item.type}-${item.id}`} item={item} {...props} />
      ))}
    </>
  );
}

function NavigatorItem({
  item,
  ...props
}: Omit<NavigatorItemListProps, 'items'> & { item: NavigatorTreeItem }) {
  const actions: ContextAction[] = [];
  if (item.type === 'device') {
    if (item.device.kind === 'terminal_block') {
      if (!props.locked)
        actions.push({ label: 'Edit TB', onSelect: () => props.onEditTerminalBlock(item.id) });
    } else {
      actions.push({
        label: item.device.kind === 'frame' ? 'Edit Frame' : 'Edit Device',
        onSelect: () => props.onEditDevice(item.id),
      });
    }
    if (item.device.kind === 'device') {
      actions.push(
        { label: 'Clone and Edit', onSelect: () => props.onCloneDevice(item.id) },
        { label: 'Export Device Template', onSelect: () => props.onExportDeviceTemplate(item.id) },
      );
    }
  }
  if (props.upgradeAction) actions.push(props.upgradeAction);
  const row = (
    <NavigatorItemButton
      item={item}
      locked={props.locked}
      active={isSelected(props.selection, item.type, item.id)}
      onSelect={() => props.onSelectObject(item.type, item.id)}
    />
  );
  const selectionRow = actions.length ? (
    <ActionContextMenu actions={actions}>
      <div className="min-w-0 flex-1">{row}</div>
    </ActionContextMenu>
  ) : (
    row
  );
  const branch = item.type === 'device' ? item.frameBranch : undefined;
  if (!branch) return <SidebarMenuSubItem>{selectionRow}</SidebarMenuSubItem>;

  const open = props.isBranchOpen(branch.key);
  return (
    <SidebarMenuSubItem data-ui="frame-tree-branch" data-frame-id={item.id}>
      <Collapsible open={open} onOpenChange={() => props.onToggle(branch.key)}>
        <div className="flex items-center gap-1">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              aria-label={`${open ? 'Collapse' : 'Expand'} ${item.label}`}
              data-ui="frame-collapse-trigger"
              className="grid h-7 w-5 shrink-0 place-items-center rounded-md text-studio-muted hover:bg-slate-100"
            >
              {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </CollapsibleTrigger>
          {selectionRow}
        </div>
        <CollapsibleContent>
          <SidebarMenuSub className="ml-5" aria-label={`${item.label} cards`}>
            {branch.cards.length ? (
              <NavigatorItemList items={branch.cards} {...props} />
            ) : (
              <SidebarMenuSubItem>
                <div className="px-2 py-1 text-xs text-studio-muted">No cards assigned</div>
              </SidebarMenuSubItem>
            )}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuSubItem>
  );
}

function NavigatorItemButton({
  item,
  locked,
  active,
  onSelect,
}: {
  item: NavigatorTreeItem;
  locked: boolean;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <SidebarMenuSubButton
      className="device-tree-draggable"
      aria-label={
        item.type === 'device' && item.device.kind === 'frame' ? `Open frame ${item.label}` : undefined
      }
      data-canvas-draggable="true"
      draggable
      isActive={active}
      title={
        locked && (item.type === 'rack' || !item.device.initialPlacement)
          ? 'Drag to a View. Start Upgrade to move installed equipment.'
          : item.type === 'device'
            ? getDeviceTreeTitle(item.device)
            : 'Drag to organize this rack'
      }
      onClick={onSelect}
      onDragEnd={clearDeviceDragData}
      onDragStart={(event) =>
        item.type === 'device'
          ? writeDeviceDragData(event, item.id)
          : writeNavigatorDragData(event, { type: 'rack', id: item.id })
      }
    >
      {item.type === 'rack' ? (
        <Server className="h-3.5 w-3.5 text-studio-muted" />
      ) : item.device.kind === 'frame' ? (
        <Folder className="h-3.5 w-3.5 text-studio-muted" />
      ) : item.device.kind === 'terminal_block' ? (
        <Cable className="h-3.5 w-3.5 text-studio-muted" />
      ) : (
        <HardDrive className="h-3.5 w-3.5 text-studio-muted" />
      )}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.66rem] font-semibold text-studio-muted">
        {item.type === 'rack'
          ? 'Rack'
          : item.device.kind === 'terminal_block'
            ? 'TB'
            : item.device.kind === 'frame'
              ? 'Frame'
              : item.device.equipmentType === 'frame_card'
                ? 'Card'
                : 'Device'}
      </span>
      <span className="text-[0.68rem] text-studio-muted">{item.meta}</span>
    </SidebarMenuSubButton>
  );
}
