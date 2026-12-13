import type {
  CablePrefix,
  Category,
  CategoryConnectorAssignment,
  ConnectorCompatibilityGroup,
  ConnectorCompatibilityGroupMember,
  ConnectorType,
  Device,
  FrameType,
  Location,
  PortDirection,
  PortGroupDirection,
  ProjectInfo,
  ProjectRoot,
  ProjectView,
  Rack,
  SubLocation,
  ViewAnnotation,
  ViewLine,
  ViewPlacement,
} from '../domain/types';
import type { StoredProjectRecovery } from './projectStorage';

export interface ProjectState {
  project: ProjectRoot;
  statusMessage: string;
  importError: string | null;
  persistenceState?: 'saving' | 'saved' | 'unsaved' | 'failed';
  projectLifecycleRevision?: number;
  persistenceBlocked?: boolean;
  storageRecovery?: StoredProjectRecovery;
}

export interface DeviceDraft {
  id?: string;
  kind?: 'device' | 'frame';
  equipmentType?: Device['equipmentType'];
  frameTypeId?: string | null;
  slotCount?: number | null;
  slotSpan?: number;
  name: string;
  code: string;
  manufacturer: string;
  model: string;
  categoryId: string;
  locationId: string;
  subLocationId?: string | null;
  role: string;
  labelPrefix: string;
  mountType: Device['mountType'];
  rackId: string | null;
  rackSizeRu: number | null;
  rackBottomRu: number | null;
  notes: string;
}

export interface DevicePortGroupDraft {
  name: string;
  direction: PortGroupDirection;
  categoryId: string;
  connectorTypeId: string;
  count: number;
  connectorCount?: number;
  channelDirections?: PortDirection[];
  portLabelPattern: string;
  devicePortLabelPattern?: string | null;
  devicePortLabels?: string[] | null;
  cablePrefix: string;
  firstCableNumber: number | null;
  createPlannedCables: boolean;
  colorOverride?: string | null;
}

export interface TerminalBlockDraft {
  id?: string;
  name: string;
  categoryId: string;
  locationId: string;
  subLocationId?: string | null;
  labelPrefix: string;
  rackId: string;
  rackBottomRu: number;
  connectorTypeId: string;
  count: number;
  notes: string;
}

export interface TerminalBlockEditInput {
  expectedProject?: ProjectRoot;
  deviceId: string;
  name: string;
  labelPrefix: string;
  categoryId: string;
  connectorTypeId: string;
  count: number;
  rackId: string;
  rackBottomRu: number;
  notes: string;
}

export interface DeviceUpdate {
  equipmentType?: Device['equipmentType'];
  frameTypeId?: string | null;
  slotCount?: number | null;
  slotSpan?: number;
  name: string;
  manufacturer?: string;
  model?: string;
  role?: string;
  notes: string;
  locationId: string;
  subLocationId?: string | null;
  rackSizeRu: number | null;
}

export interface DeviceEditUpdate extends DeviceUpdate {
  code: string;
  categoryId: string;
  labelPrefix: string;
}

export interface ExistingDevicePortGroupEdit {
  topology?: DevicePortGroupDraft;
  id: string;
  name: string;
  portLabelPattern: string;
  devicePortLabelPattern?: string | null;
  devicePortLabels?: Array<{ portId: string; label: string }> | null;
  colorOverride?: string | null;
}

export interface NewDevicePortGroupEdit extends DevicePortGroupDraft {
  localId: string;
}

export type EditDevicePortGroupOrderItem =
  | { kind: 'existing'; id: string }
  | { kind: 'new'; localId: string };

export interface EditDeviceInput {
  expectedProject?: ProjectRoot;
  removedPortGroupIds?: string[];
  deviceId: string;
  deviceUpdates: DeviceEditUpdate;
  existingPortGroups: ExistingDevicePortGroupEdit[];
  newPortGroups: NewDevicePortGroupEdit[];
  portGroupOrder?: EditDevicePortGroupOrderItem[];
}

export type ProjectAction =
  | {
      type: 'CHANGE_MODE';
      payload: { operation: import('../domain/projectModes').ModeOperation; expected: ProjectRoot };
    }
  | { type: 'ADD_CABLE_TYPE'; payload: import('../domain/types').CableType }
  | { type: 'RENAME_CABLE_TYPE'; payload: { id: string; name: string } }
  | { type: 'DELETE_CABLE_TYPE'; payload: { id: string } }
  | { type: 'ASSIGN_CABLE_TYPE'; payload: { cableId: string; cableTypeId: string } }
  | { type: 'ADD_FRAME_TYPE'; payload: FrameType }
  | { type: 'UPDATE_FRAME_TYPE'; payload: { id: string; name: string } }
  | { type: 'DELETE_FRAME_TYPE'; payload: { id: string } }
  | { type: 'ASSIGN_FRAME_CARD'; payload: { cardId: string; frameId: string; startSlot: number } }
  | { type: 'SWAP_FRAME_CARDS'; payload: { frameId: string; sourceCardId: string; targetCardId: string } }
  | { type: 'UNASSIGN_FRAME_CARD'; payload: { cardId: string } }
  | { type: 'DELETE_FRAME'; payload: { id: string } }
  | { type: 'RESUME_AUTOSAVE' }
  | { type: 'NEW_PROJECT' }
  | { type: 'LOAD_SAMPLE_PROJECT' }
  | {
      type: 'IMPORT_PROJECT_JSON';
      payload: {
        project: ProjectRoot;
        validationIssues: ProjectRoot['validationIssues'];
        removedViewLineCount: number;
      };
    }
  | { type: 'IMPORT_PROJECT_FAILED'; payload: { message: string } }
  | {
      type: 'SET_PERSISTENCE_STATE';
      payload: { persistenceState: ProjectState['persistenceState']; message?: string };
    }
  | { type: 'UPDATE_PROJECT_INFO'; payload: Pick<ProjectInfo, 'name' | 'customer' | 'revision'> }
  | { type: 'ADD_CATEGORY'; payload: Category }
  | {
      type: 'UPDATE_CATEGORY';
      payload: { id: string; updates: Partial<Pick<Category, 'name' | 'defaultCablePrefix' | 'color'>> };
    }
  | { type: 'ADD_CATEGORY_CONNECTOR_ASSIGNMENT'; payload: CategoryConnectorAssignment }
  | { type: 'REMOVE_CATEGORY_CONNECTOR_ASSIGNMENT'; payload: { categoryId: string; connectorTypeId: string } }
  | { type: 'ADD_CONNECTOR_GROUP'; payload: ConnectorCompatibilityGroup }
  | {
      type: 'UPDATE_CONNECTOR_GROUP';
      payload: { id: string; updates: Pick<ConnectorCompatibilityGroup, 'name'> };
    }
  | { type: 'ADD_CONNECTOR_GROUP_MEMBER'; payload: ConnectorCompatibilityGroupMember }
  | { type: 'REMOVE_CONNECTOR_GROUP_MEMBER'; payload: { groupId: string; connectorTypeId: string } }
  | { type: 'ADD_CONNECTOR_TYPE'; payload: ConnectorType }
  | {
      type: 'UPDATE_CONNECTOR_TYPE';
      payload: {
        id: string;
        updates: Partial<Pick<ConnectorType, 'name' | 'iconKey' | 'mode' | 'channelCount'>>;
      };
    }
  | { type: 'ADD_CABLE_PREFIX'; payload: CablePrefix }
  | { type: 'ADD_LOCATION'; payload: Location }
  | {
      type: 'UPDATE_LOCATION';
      payload: { id: string; updates: Pick<Location, 'name' | 'description'> };
    }
  | { type: 'ADD_SUB_LOCATION'; payload: SubLocation }
  | {
      type: 'UPDATE_SUB_LOCATION';
      payload: { id: string; updates: Pick<SubLocation, 'name' | 'description'> };
    }
  | { type: 'DELETE_SUB_LOCATION'; payload: { id: string } }
  | { type: 'ADD_RACK'; payload: Rack }
  | {
      type: 'UPDATE_RACK';
      payload: { id: string; updates: Pick<Rack, 'name' | 'heightRu' | 'numberingDirection'> };
    }
  | { type: 'ADD_VIEW'; payload: ProjectView }
  | {
      type: 'UPDATE_VIEW';
      payload: {
        id: string;
        updates: Partial<Pick<ProjectView, 'name' | 'description' | 'pageSize' | 'orientation'>>;
      };
    }
  | { type: 'DELETE_VIEW'; payload: { id: string } }
  | { type: 'ADD_VIEW_PLACEMENT'; payload: { viewId: string; placement: ViewPlacement } }
  | {
      type: 'UPDATE_VIEW_PLACEMENT';
      payload: {
        viewId: string;
        placementId: string;
        updates: Partial<Pick<ViewPlacement, 'xMm' | 'yMm' | 'scale' | 'labelOverride'>>;
      };
    }
  | { type: 'REMOVE_VIEW_PLACEMENT'; payload: { viewId: string; placementId: string } }
  | { type: 'ADD_VIEW_LINE'; payload: { viewId: string; line: ViewLine } }
  | {
      type: 'UPDATE_VIEW_LINE';
      payload: {
        viewId: string;
        lineId: string;
        updates: Partial<
          Pick<
            ViewLine,
            'from' | 'to' | 'label' | 'waypoints' | 'color' | 'width' | 'labelOrientation' | 'labelPosition'
          >
        >;
      };
    }
  | { type: 'REMOVE_VIEW_LINE'; payload: { viewId: string; lineId: string } }
  | { type: 'ADD_VIEW_ANNOTATION'; payload: { viewId: string; annotation: ViewAnnotation } }
  | {
      type: 'UPDATE_VIEW_ANNOTATION';
      payload: { viewId: string; annotationId: string; annotation: ViewAnnotation };
    }
  | { type: 'REMOVE_VIEW_ANNOTATION'; payload: { viewId: string; annotationId: string } }
  | {
      type: 'REPLACE_VIEW_CANVAS';
      payload: {
        viewId: string;
        canvas: Pick<ProjectView, 'placements' | 'lines' | 'annotations'>;
      };
    }
  | { type: 'ADD_DEVICE'; payload: { device: DeviceDraft; portGroups: DevicePortGroupDraft[] } }
  | { type: 'ADD_TERMINAL_BLOCK'; payload: { terminalBlock: TerminalBlockDraft } }
  | { type: 'EDIT_TERMINAL_BLOCK'; payload: TerminalBlockEditInput }
  | { type: 'DELETE_TERMINAL_BLOCK'; payload: { id: string } }
  | { type: 'CONNECT_PORTS'; payload: import('../domain/connections').ConnectPortsInput }
  | { type: 'DISCONNECT_PORT'; payload: import('../domain/connections').DisconnectPortInput }
  | { type: 'UPDATE_DEVICE'; payload: { id: string; updates: DeviceUpdate } }
  | { type: 'EDIT_DEVICE'; payload: EditDeviceInput }
  | {
      type: 'MOVE_MOUNTED_DEVICE';
      payload: { deviceId: string; targetRackId: string; targetBottomRu: number };
    }
  | {
      type: 'MOVE_NAVIGATOR_ITEM_TO_FOLDER';
      payload: {
        itemType: 'device' | 'rack';
        itemId: string;
        targetLocationId: string;
        targetFolderId: string | null;
      };
    }
  | { type: 'UNASSIGN_DEVICE_FROM_RACK'; payload: { deviceId: string } }
  | { type: 'DELETE_LOCATION'; payload: { id: string } }
  | { type: 'DELETE_RACK'; payload: { id: string } }
  | { type: 'DELETE_DEVICE'; payload: { id: string } }
  | { type: 'VALIDATE_PROJECT' }
  | { type: 'DISMISS_IMPORT_ERROR' };
