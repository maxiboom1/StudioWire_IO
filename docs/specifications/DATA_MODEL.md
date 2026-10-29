# StudioWire IO Data Model

**Policy transition:** This document describes the unchanged `0.2.9.10` implementation, including existing legacy behavior. The approved [development policy](../agent-rules/studiowire/versions-and-compatibility.md) is current-format-only; runtime legacy removal is a separate pending step. Legacy descriptions here are implementation facts, not commitments to retain support.

Project data is the source of truth. StudioWire IO imports and exports a single JSON document using current schema version `0.2.9.10`. Version `0.2.8.25` is the retained compatibility baseline for the View model: importing or restoring that version first adds `views: []` at `0.2.9.00`, then advances through the staged chain to `0.2.9.04`. The `0.2.9.04 -> 0.2.9.05` migration deliberately removes and reports legacy boundary-anchored View lines before adopting port/range endpoints; `.05 -> .06 -> .07` is shape-preserving. The `.07 -> .08` migration adds presentation-only device-port fields and three-digit LabelRules while preserving every existing cable string, cable ID, ledger, reference, View line, and annotation. The `.08 -> .09` migration adds `flexPathId: null` to existing manual View-line waypoints without changing their coordinates or any engineering record; `.09 -> .10` is shape-preserving and only refines transient route editing.

Active StudioWire IO app and project schema versions always match and use four numeric components.

IDs are stable strings. References use IDs, not display names. Dates use ISO 8601 strings.

## Device Templates

Device templates are bundled application catalog data, not part of `ProjectRoot`. New exports use independent template schema version `0.2.0`; `0.1.0` remains import-compatible. Templates live under `collections/devices/<Manufacturer>/<Category>/<Model>/*.studiowire-device.json`.

A template contains Device Name, Device sub-name, manufacturer, model, primary category name, optional rack height, and ordered I/O interfaces. Each I/O interface contains I/O Name, direction, category name, connector name, count, Cable Label Pattern, nullable Device Port Label Pattern, nullable index-ordered manual device-label array, and an effective `#RRGGBB` color. Template schema `0.2.0` stores this presentation state without project IDs or allocations; `0.1.0` imports default it to the cable-label mirror.

Templates use semantic category and connector names because project IDs are local to one project. They never store object IDs, locations, folders, rack placement, cable prefixes, cable numbers, numbering ranges, planned cable IDs, or cable records. Loading a template resolves names against project settings, derives cable prefixes from matched categories, allocates fresh proposed ranges through the normal Add Device workflow, and populates the form without creating a device.

## ProjectRoot

Top-level project object:

- `schemaVersion`: current fixed string `0.2.9.10`.
- `project`: `ProjectInfo`.
- `settings`: `Settings`.
- `locations`: `Location[]`.
- `subLocations`: `SubLocation[]`.
- `racks`: `Rack[]`.
- `views`: `ProjectView[]`.
- `devices`: `Device[]`.
- `portGroups`: `PortGroup[]`.
- `ports`: `Port[]`.
- `cables`: `Cable[]`.
- `numberingLedgers`: `NumberingLedger[]`.
- `validationIssues`: `ValidationIssue[]`.
- `changeLog`: `ChangeLogEntry[]`.

## ProjectInfo

Fields:

- `id`
- `name`
- `customer`
- `revision`
- `status`: `draft`, `approved`, or `as_built`
- `createdAt`
- `updatedAt`
- `createdBy`
- `updatedBy`

## Settings

Fields:

- `categories`: `Category[]`
- `connectorTypes`: `ConnectorType[]`
- `categoryConnectorAssignments`: `CategoryConnectorAssignment[]`
- `connectorCompatibilityGroups`: `ConnectorCompatibilityGroup[]`
- `connectorCompatibilityGroupMembers`: `ConnectorCompatibilityGroupMember[]`
- `cablePrefixes`: `CablePrefix[]`
- `rackDefaults`: `RackDefaults`
- `labelRules`: `LabelRules`

Default categories are VIDEO, Audio, Network, Reference, RF, Control, and AV. Each category has a default cable prefix and a hex display color. The matching default cable prefixes are V, A, N, R, RF, C, and AV.

Connector types are a global catalog, for example BNC, XLR, PL, RJ45, and HDMI. Each connector has an `iconKey` selecting a fixed in-app CSS-drawn connector symbol. Connector icons are app-owned CSS drawings, not user-provided image assets, file paths, or stored SVG. Categories assign the connector types that are valid for that category. A port can select only connector types assigned to its category.

Direct connections are strict by default: endpoints must share a category and the same connector type. Connector compatibility groups are the advanced override for direct cross-connector connections inside one category. If two different connector types are members of the same category-scoped group, they can be connected directly. Connectors in different categories or different groups require conversion somewhere else in the design.

Default connector assignments follow the maintained operator baseline. VIDEO includes BNC, Micro BNC, and SDI DIN. Audio includes BNC, XLR, PL, RCA, RJ45, DB25, MADI BNC, MADI Fiber, and SFP. Network includes RJ45, SFP, and Fiber; Reference and RF use BNC; Control uses GPIO and RJ45; and AV uses DVI. MiniDIN, HDMI, and Other remain available in the global connector catalog without default category assignments.

The default Video connector group exists with no members. The default Audio connector group contains XLR, PL, and RCA. An empty group does not make different connector types compatible.

Cable numbers use a minimum three-digit `PREFIX-001` format. Examples include `V-001`, `A-021`,
`N-100`, `RF-001`, `V-1023`, and `V-10000`. Imported legacy numbers with four or more digits remain
valid and are not rewritten; new allocations use the current three-digit minimum while the numbering
ledger continues to reserve numeric indices independently from their displayed padding.

## Category

Fields:

- `id`
- `name`
- `defaultCablePrefix`
- `color`: `#RRGGBB`

## ConnectorType

Fields:

- `id`
- `name`
- `iconKey`: `bnc`, `xlr`, `rj45`, `fiber`, `sfp`, `hdmi`, `db25`, or `generic`

Connector type names must be unique in the global connector catalog.

## CategoryConnectorAssignment

Fields:

- `id`
- `categoryId`
- `connectorTypeId`

A category connector assignment makes one global connector type selectable for ports in one category. The same connector type can be assigned to multiple categories, for example BNC can be assigned to Video, Audio, Reference, and RF.

## ConnectorCompatibilityGroup

Fields:

- `id`
- `categoryId`
- `name`

Compatibility group names must be unique within a category. Connectors in the same category and group are directly compatible; connectors in different groups require conversion somewhere else in the design.

## ConnectorCompatibilityGroupMember

Fields:

- `id`
- `groupId`
- `connectorTypeId`

Group members must reference connectors assigned to the group's category.

## CablePrefix

Fields:

- `id`
- `prefix`
- `name`

## RackDefaults

Fields:

- `heightRu`
- `numberingDirection`: `bottom_to_top` or `top_to_bottom`

New racks default to 48 RU unless the user changes the Add Rack form. Existing rack records keep their stored `heightRu` values and are not rewritten when defaults change.

## LabelRules

Fields:

- `cableNumberFormat`
- `cableNumberPadding`

## Location

Fields:

- `id`
- `name`
- `description`

## SubLocation

Fields:

- `id`
- `locationId`
- `name`
- `description`

Sub-locations are the stored data records for user-facing folders inside one main location. A rack, device, or terminal block may reference a folder in its assigned location or may leave `subLocationId` as `null`.

Folders, racks, standard devices, and terminal blocks share one trimmed, case-insensitive project-item name namespace. Locations use a separate trimmed, case-insensitive namespace. Folder deletion is allowed only when no rack, standard device, or terminal block references it. Location changes preserve `subLocationId` only when the folder belongs to the new location; otherwise `subLocationId` is reset to `null`.

## Rack

Fields:

- `id`
- `locationId`
- `subLocationId`
- `name`
- `heightRu`
- `numberingDirection`: `bottom_to_top` or `top_to_bottom`

`subLocationId` is optional and may be `null`; when set, it must reference a folder inside the same location. Folder membership is organizational. A rack may be moved into a folder, back to its parent location, or to another location.

## Device

Devices use a `kind` discriminator.

Fields:

- `id`
- `name`
- `kind`: `device` or `terminal_block`
- `code` for standard devices
- `manufacturer` for standard devices
- `model` for standard devices
- `categoryId`
- `locationId`
- `subLocationId`
- `role` for standard devices
- `labelPrefix`
- `mountType`: `rack`, `non_rack`, or `virtual`
- `rackId`
- `rackSizeRu`
- `rackBottomRu`
- `status`
- `notes`
- `createdAt`
- `updatedAt`

Current devices use `planned` or `connected` status. Standard-device deletion is a hard delete: the device, its child port groups, its child ports, its device-owned planned cables, and its device-owned allocated numbering ranges are removed. Any surviving connected cable slots affected by the deleted device are reset to planned state where they still have a surviving owner port. Released allocated numbers may be suggested and reallocated again; reserved gaps remain blocked.

`locationId` is required for all devices and terminal blocks and must reference an existing location. `subLocationId` is optional and may be `null`; when set, it must reference a folder inside the same location. Virtual and non-rack devices are still assigned to a location even when they are not rack-mounted.

Rack-mounted devices and terminal blocks can move between folders inside their rack's current location. Moving them to another location is blocked until they are released from the rack. Moving a rack to another location updates mounted items to that location and clears any folder assignment that does not belong to the new location.

Standard devices use `kind: "device"` and may be virtual, non-rack, or rack-mounted. Rack-mounted standard devices can be unassigned from a rack, which clears `rackId` and `rackBottomRu`, changes `mountType` to `non_rack`, preserves `rackSizeRu`, and keeps the rack's current location when the rack exists. Imported older devices without `kind` are normalized to standard devices.

Terminal blocks use `kind: "terminal_block"` and are stored in the same `devices` array. They omit `code`, `manufacturer`, `model`, and `role`; current-version imports reject those standard-device fields on terminal blocks. Terminal blocks are always rack-mounted, must reference a rack and bottom RU, and must have `rackSizeRu: 1`.

Terminal block edits preserve existing port IDs by rear/front face and connector index. Increasing count appends matching ports. Reducing count is blocked while a removed port is referenced by a cable. TB deletion removes the TB, its groups, and its ports while restoring any surviving standard-device planned cable owner affected by a connection.

## ProjectView

Views are project-owned presentation records. They arrange live references to existing devices, terminal blocks, and racks on an ISO page and store drawing-only annotations. A View never owns or copies engineering records and cannot create, remove, renumber, connect, or disconnect ports or physical cables.

Fields:

- `id`
- `name`: trimmed, required, and case-insensitively unique among Views only
- `description`
- `pageSize`: `a4` or `a3`
- `orientation`: `portrait` or `landscape`
- `placements`: `ViewPlacement[]`
- `lines`: `ViewLine[]`
- `annotations`: `ViewAnnotation[]`

A new View defaults to A3 portrait. Page dimensions are stored implicitly by `pageSize` and `orientation`: A4 portrait is 210 x 297 mm, A4 landscape is 297 x 210 mm, A3 portrait is 297 x 420 mm, and A3 landscape is 420 x 297 mm. All View coordinates and dimensions use millimetres. Format changes retain coordinates; items outside the new page remain loadable and are reported as warnings.

### ViewPlacement

Fields:

- `id`
- `sourceType`: `device` or `rack`
- `sourceId`: live reference to an existing record of the declared source type
- `xMm`
- `yMm`
- `scale`: uniform scale from 0.25 through 3
- `labelOverride`: View-local label or `null`

An exact source may appear only once in one View. A rack and a device mounted in that rack are different representations and may both be placed. Standard devices, terminal blocks, and racks remain live read-only representations of their project records; placement data never changes location or rack assignment.

Placement bounds use the same deterministic natural sizes for validation, insertion, movement, and rendering. Standard devices are 92 mm wide and uniformly reduce the Device Workspace source diagram from 940 px: natural height is `(82 + rowCount * 50) * 92 / 940` mm. This preserves the exact source aspect ratio for the header, rows, connector icons, anchors, lines, and labels. Terminal blocks also render at 92 mm wide by uniformly reducing the shared source diagram: its natural height is `(39 + ceil(rowCount / 16) * 158 + 28) * 92 / 1452` mm. Standard-device row count is the larger of its ordered left and right presentation columns; terminal-block row count is the larger of its rear and front faces. Racks are 58 mm wide, with an 8 mm header and 3 mm per current rack unit. A missing-source placeholder is 60 x 30 mm. The stored uniform scale multiplies both natural dimensions.

Version `0.2.9.02` renders placements as read-only live references. Maintenance labels through `0.2.9.02-fix-4` do not change that schema: standard View devices uniformly reduce the complete Device Workspace diagram, with passive endpoint stubs replacing crosspoint controls. The persisted `scale` field remains valid for compatibility and any existing value is rendered uniformly. The current operator UI provides no per-placement resize gesture or Scale field; its View-level Device Size control sets every `sourceType: 'device'` placement to `0.7`, `0.8`, `0.9`, or `1` in one domain operation. Rack scale is unchanged. Device/TB port labels, cable numbers, destination summaries, and rack contents are always resolved from current project records and are never copied into a View. The optional `labelOverride` is presentation-only. Moving, View-wide scaling, labeling, or removing a placement may mutate only the owning View's `placements` plus normal project stamps/change-log metadata; removing a placement also removes View lines attached to that placement. It cannot modify locations, folders, rack assignments, devices, port groups, ports, cables, endpoints, or numbering ledgers.

Fix 4 refines the virtual alignment grid without adding persistent fields. The grid origin is 10 mm. At View device scale `s`, horizontal and vertical pitch are both `(50 * 92 / 940) * s` mm, matching one standard-device I/O row. Direct navigator drops, committed movement, coordinate edits, and keyboard movement use the same grid; Alt bypasses pointer snapping. Normal drops and moves choose the nearest fitting grid cell when the live block can fit. Changing the View device size preserves each placement's grid column/row while updating all device/TB scales; manual line waypoints and annotations remain at their absolute millimetre coordinates.

### ViewLine

Fields:

- `id`
- `from`: `ViewLineEndpoint`
- `to`: `ViewLineEndpoint`
- `label`: the View-local custom meaning of the line
- `waypoints`: `ViewLineWaypoint[]`
- `color`: `black`, `red`, `blue`, `green`, `orange`, `purple`, `gray`, or `teal`
- `width`: `hairline`, `thin`, `medium`, or `wide`
- `labelOrientation`: `horizontal` or `vertical`
- `labelPosition`: normalized route distance from 0 through 1

Each endpoint is either `{ kind: 'port', placementId, portId }` for a rendered standard-device I/O row or `{ kind: 'port_range', placementId, annotationId }` for an I/O Range on that standard device. Both endpoints must resolve to different standard-device placements in the same View. Terminal blocks, racks, missing sources, empty rows, Text, Areas, and generic placement boundaries cannot anchor lines. Parallel lines between the same placements are allowed.

The stored port and annotation IDs are stable presentation anchors only. They do not assert direction, connectivity, cable ownership, cable count, or engineering endpoint semantics and never mutate physical cables or ports. The visible outer white device-row squares become focusable anchors only while the Line tool is active. Rows covered by an I/O Range remain visible but are inactive; the range provides one matching square at its midpoint.

`ViewLineWaypoint` extends `ViewPoint` with `flexPathId: string | null`. An ungrouped manual bend uses `null`. Four consecutive waypoints sharing one non-empty line-scoped ID form one **Flex path**: a non-zero orthogonal U-shaped detour that returns to its source segment axis. Multiple Flex paths may exist on a line, but Flex paths cannot nest or share waypoint members.

Routes are always rendered orthogonally. Empty `waypoints` requests automatic routing, beginning with a 5 mm outward extension from each live endpoint. Manual bend editing stores internal millimetre coordinates, while the canonical route resolver elastically aligns the terminal legs to live left/right anchors and inserts safe orthogonal elbows when required. Moving/scaling a placement, changing source row geometry, reconnecting an endpoint, or changing an I/O Range can therefore never render a diagonal segment. Duplicate and redundant collinear points are normalized without breaking valid Flex membership. Resetting a route clears every grouped and ungrouped waypoint. Removing a placement removes its attached lines. Removing a referenced I/O Range confirms and removes its attached lines atomically.

When a line is selected, midpoint controls represent straight segments. Dragging a midpoint moves that segment parallel while adjacent legs extend or contract. Shift-dragging an eligible midpoint creates a four-bend Flex path with a two-grid-pitch span and user-controlled perpendicular depth; segments shorter than four grid pitches are ineligible. Flex creation is never initiated from a corner handle. Dragging Flex corners adjusts its span/depth while preserving the U invariant. Removing a selected Flex corner removes the complete four-waypoint group. All route gestures are View-history transactions and never alter cable or port records.

New lines default to black, Thin, horizontal labels, and `labelPosition: 0.5`. Labels always render black. `labelPosition` uses Manhattan arc length along the complete rendered orthogonal polyline; dragging projects the label to the closest route segment and commits one normalized value. Vertical labels read bottom-to-top. Missing port/range anchors remain structurally loadable, validate as relational errors, and render a selectable warning so the drawing-only line can be removed.

### ViewAnnotation

Text annotation fields:

- `id`
- `kind`: `text`
- `xMm`
- `yMm`
- `widthMm`: positive width
- `text`
- `size`: `small`, `medium`, or `large`

Area annotation fields (stored as the compatibility variant `kind: 'group'`):

- `id`
- `kind`: `group`
- `xMm`
- `yMm`
- `widthMm`: positive width
- `heightMm`: positive height
- `label`

I/O Range annotation fields:

- `id`
- `kind`: `port_range`
- `placementId`: a standard-device placement in the same View
- `side`: `left` or `right`
- `startPortId` and `endPortId`: stable presentation anchors resolved against current rendered device rows
- `label`: optional free presentation text; an empty string renders only the brace

An I/O Range is a View-only black brace and green vertical label spanning a contiguous live row range. Reverse selection is normalized to current presentation order. Same-side ranges may not share a row; different sides are independent. Port IDs do not assert connectivity, direction, cable count, or cable ownership. Missing ports remain structurally loadable and produce relational validation errors. The range moves and scales with its placement and cannot be independently moved, resized, colored, or offset.

Area rectangles are visual backgrounds, not containers; moving one does not move enclosed elements. Transient multi-selection may contain placements, Text, and Areas only and is never serialized. A full-containment marquee or Ctrl/Cmd toggle creates that temporary selection; one shared millimetre delta preserves relative positions during atomic collective movement. View render ordering is Area rectangles, lines, placements, text, then transient selection controls.

### Transient View Canvas History

Version `0.2.9.06` keeps a non-persistent history for the active View's `placements`, `lines`, and `annotations` arrays. It retains at most 50 before-snapshots plus redo snapshots. A completed canvas command creates one entry only when those arrays change; continuous pointer movement, no-op commands, selection changes, and focus changes create none. A new edit after undo clears redo.

History covers placement, line, waypoint, Text, Area, I/O Range, style, label, and atomic collective mutations. It excludes View CRUD, View metadata/page settings, imports, autosave, and underlying device/rack/port/cable changes. Switching Views, deleting the active View, or replacing the project resets history. Source-only changes preserve the history because View canvas arrays have not changed. Undo/redo restores only the three View canvas arrays and is never serialized to project JSON or autosave.

Deleting a source device or terminal block removes its matching placements from every View and removes only lines and I/O Ranges attached to those placements. Deleting a rack does the same for direct rack placements. Deleting a device mounted inside a placed rack does not remove the rack placement. Unrelated Text/Area annotations and placements remain unchanged. Structurally valid imported dangling references remain loadable, are reported by relational validation, and may be rendered as removable missing-source placeholders.

## PortGroup

Fields:

- `id`
- `deviceId`
- `name`
- `direction`: `input`, `output`, `bidirectional`, `rear`, or `front`
- `categoryId`
- `connectorTypeId`
- `count`
- `portLabelPattern`
- `devicePortLabelPattern`: string or `null`
- `devicePortLabelMode`: `pattern` or `manual`
- `cablePrefix`
- `firstCableNumber`
- `lastCableNumber`
- `numberingRangeId`
- `createPlannedCables`
- `locked`
- `colorOverride`

`portLabelPattern` is the Cable Label Pattern and remains the source for `Port.label`, cable endpoints,
and planned-cable labels. `devicePortLabelPattern` is presentation-only. `null` means the device body
mirrors `Port.label`; otherwise it independently generates the label rendered inside the device body.
Both patterns support `{I/O NAME}`, `{NAME}`, `{DEVICE}`, `{0}`, `{00}`, and `{000}`. `{I/O NAME}` is
the canonical token for the parent I/O interface name. `{NAME}` remains a supported compatibility alias.
`{DEVICE}` resolves to the device label prefix. `{0}` resolves to the unpadded 1-based port index;
`{00}` and `{000}` pad it to two or three digits. Interface-name tokens always resolve from
`PortGroup.name`, never from the device sub-name.

In `pattern` mode, every port in the group keeps `devicePortLabelOverride: null` and the displayed label
is resolved live from the device pattern or Cable Label Pattern fallback. Editing one generated row
materializes all current row labels for that I/O interface and switches the group to `manual`. In manual
mode every group port has a non-empty override, pattern changes do not overwrite those values, and Reset
to Pattern clears every override in the group together. These fields never alter engineering connectivity,
cable endpoint labels, cable numbers, or numbering ledgers.

Standard devices use `input`, `output`, or `bidirectional` groups. Terminal blocks use exactly one `rear` group and one `front` group with matching count, category, and exact connector type.

Both terminal-block groups always use `createPlannedCables: false`, null allocation fields, and ports with `plannedCableId: null`.

PortGroup allocation semantics are mode-specific:

- If `createPlannedCables` is `true`, `firstCableNumber`, `lastCableNumber`, and `numberingRangeId` must be set. The range must reference an allocated ledger range, generated ports must link to planned cables, and planned cable numbers must be covered by that range.
- If `createPlannedCables` is `false`, `firstCableNumber`, `lastCableNumber`, and `numberingRangeId` must be `null`. Generated ports must keep `plannedCableId` as `null`, no planned cables are created, and no cable ledger allocation is made.

`colorOverride` is either `null` or a `#RRGGBB` display color. `null` means the group inherits its category color.

## Port

Fields:

- `id`
- `deviceId`
- `portGroupId`
- `index`
- `name`
- `label`
- `devicePortLabelOverride`: string or `null`
- `direction`
- `categoryId`
- `connectorTypeId`
- `plannedCableId`
- `notes`

## Cable

Fields:

- `id`
- `number`
- `prefix`
- `index`
- `status`: `planned`, `connected`, or `retired`
- `sideAEndpoint`: `Endpoint`
- `sideBEndpoint`: `Endpoint`
- `labelTop`
- `labelMiddle`
- `labelBottom`
- `notes`

Cable records represent physical cable numbers. Direction is handled by connected port direction, not by cable side naming.

Planned cable labels use this rule:

- `labelTop`: side A/source-side display label for generated planned cables.
- `labelMiddle`: cable number.
- `labelBottom`: side B/destination-side display label for generated planned cables.

Output and bidirectional planned cables use the device port as the source and unknown destination. Input planned cables use unknown source and the device port as the destination.

Terminal block ports never generate planned cables or reserve numbering ranges. Connecting two TB front ports allocates one cable number from the category default prefix at connection time. Disconnecting that patch retires the connection-owned number so it is not reused.

Connected cables use `sideAEndpoint` and `sideBEndpoint` as neutral physical ends. When two ports are connected, the selected/clicked port is written to side A and the chosen target is written to side B. If both ports have planned cable numbers, the lower cable number becomes `connected` and the higher cable becomes `retired`.

Connected cable endpoints must share a category, and each endpoint connector must be assigned to that category. Exact connector type matches are directly compatible. Different connector types must be members of the same category-scoped compatibility group.

## NumberingLedger

Fields:

- `prefix`
- `nextSuggested`
- `ranges`: `NumberingRange[]`

`nextSuggested` must be a positive integer that points to the earliest currently available number for the prefix. It must not fall inside an allocated range or reserved gap.

## NumberingRange

Fields:

- `id`
- `prefix`
- `from`
- `to`
- `status`: `allocated` or `reserved_gap`
- `ownerType`
- `ownerId`
- `reason`
- `createdAt`

Reserved gaps cannot be reused. Allocated ranges owned by a deleted standard device's port groups are removed during hard delete so those cable numbers may be reused.

## Endpoint

Fields:

- `type`: `device_port`, `tb_port`, `external`, or `unknown`
- `id`
- `label`

`tb_port` identifies a terminal block port endpoint. Rear and front TB faces are distinct ports. Connection-chain validation follows matching rear/front ports by terminal block connector index.

## ValidationIssue

Fields:

- `id`
- `severity`: `error`, `warning`, or `info`
- `code`
- `message`
- `objectType`
- `objectId`

## ChangeLogEntry

Fields:

- `id`
- `timestamp`
- `message`
- `author`

## Import And Persistence

Browser import, startup recovery, CLI validation, project summaries, and fixture checks use the same staged import pipeline. The runtime structural validator introduced in `0.2.7.1` is the authoritative project boundary: JSON syntax parsing, safe schema-version inspection, compatible-version migration, current JSON Schema validation, and relational validation. Structural errors block import and preserve the open project. Relational validation issues are normal `ValidationIssue[]` data and may be imported when the structure is valid. Version `0.2.8.25` migrates by adding an empty Views collection at `0.2.9.00`; previous stages advance to `0.2.9.04`, the `.04 -> .05` step removes/counts legacy boundary lines and preserves all other records, and `.05 -> .06` preserves the current shape before structural validation.

Views are stored in the normal project JSON and the same compact autosave under `studiowire.io.project.current`; no separate View file or storage key exists. Startup recovery also checks known legacy keys in order, so a corrupt newer record does not block a valid older record. A restored `0.2.8.25` autosave is migrated to the current schema in memory and written back through the normal autosave lifecycle. Storage read, write, remove, quota, and security failures must not crash the app; failed autosave leaves the in-memory project exportable.
