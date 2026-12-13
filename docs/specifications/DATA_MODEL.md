# StudioWire IO Data Model

Project data is the source of truth. StudioWire IO imports and exports one JSON document using current schema version `0.2.11.00`. Application and project schema versions match and use four numeric components. The independent current device-template schema is `0.4.0`.

Development imports accept only these current formats. Unsupported versions are rejected without migration or mutation; rejected autosave contents remain recoverable. See [versions and compatibility](../agent-rules/studiowire/versions-and-compatibility.md).

IDs are stable strings. References use IDs, not display names. Dates use ISO 8601 strings. Connector channels have no pin-level representation or electrical compatibility semantics.

Version `0.2.10.5` preserved the engineering shape. Multi-channel group icons/range labels do not replace or renumber child Ports. Frame drag sessions/previews and navigator collapse state are transient, not JSON. An ordinary drop uses frame-card assignment; a swap exchanges two installed cards' original starting slots in one transaction while preserving identities, spans and wiring. Both resulting spans must fit without overlap. Load Sample replaces the active project with the bundled current engineering example through the normal guarded persistence lifecycle.

## Project lifecycle — 0.2.11.00

ProjectInfo.mode is planning, production or upgrade, independently of status. ProjectRoot.upgrade holds a sparse UpgradeBaseline only during Upgrade. ProjectRoot.lastUpgradeReport holds the latest completed UpgradeReport or null. Baselines capture startedAt, a checksum of the original Production project to detect incomplete recovery data, the Production ProjectInfo, validationIssues, changeLogLength, original settings on first edit and per-collection originals, added IDs and original ordering when required. Ledgers use prefix as identity. Restore uses these original values without changing the previous report. A report stores startedAt, completedAt and immutable hardware and wiring differences with identity, kind, device, cable and before/after details. Metadata, catalog, placement and View edits participate in rollback only.

Device.initialPlacement and Cable.initialSpecification are optional one-time permissions for Production additions. Cable.replacement marks a freshly issued slot that takes priority on the next connection. These flags do not indicate physical installation. Independent IDs survive display-number changes. A connected cable can be connection-owned if a direct reroute preserves a cable that no longer touches its former owner. Each AUTO group lists allocated numberingRangeIds in port order. First and last numbers summarize the first and last port and do not imply a continuous range. Retired numbers remain allocated to the archived cable, with no live endpoints. Standby keeps a temporarily unused port allocation tied to a connected port.

## Device Templates

Device templates are bundled catalog data, not part of `ProjectRoot`. The current-only `0.4.0` format lives under `collections/devices/<Manufacturer>/<Category>/<Model>/*.studiowire-device.json`.

The device definition contains name, sub-name, manufacturer, model, category name, nullable rack height, `equipmentType`, nullable `frameTypeName` and positive `slotSpan`. Standalone devices have no family and span one; cards require a family name and do not have independent rack height. Frame templates and frame cloning are deferred.

Each ordered I/O interface contains name, summarized direction, category and connector names, total `count`, physical `connectorCount`, expected `connectorMode`, `channelsPerConnector`, index-ordered `channelDirections`, Cable Label Pattern, nullable Device Port Label Pattern, nullable index-ordered manual labels and effective hex color. Count equals connector count times channels per connector; the direction array has one actual direction per generated row. All counts, directions and manual-label lengths must agree.

Templates use semantic names rather than project-local IDs. Loading resolves categories, connectors, expected connector capacity and frame family against Settings, derives project cable prefixes and fresh ranges, and populates Add Device for review. Templates never contain project IDs, placements, cable records, physical cable-type choices, cable numbers, allocations or frame/slot instance assignments.

## ProjectRoot

Top-level project object:

- `schemaVersion`: current fixed string `0.2.11.00`.
- `project`: `ProjectInfo`.
- `upgrade`: `UpgradeBaseline` or null.
- `lastUpgradeReport`: `UpgradeReport` or null.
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
- `mode`: `planning`, `production` or `upgrade`
- `customer`
- `revision`
- `status`: `draft`, `approved`, or `as_built`
- `createdAt`
- `updatedAt`
- `createdBy`
- `updatedBy`

## Settings

Fields:

- `cableTypes`: `CableType[]`
- `frameTypes`: `FrameType[]`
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

All connected channels share a category and their parent connector types must be assigned to that category. Two single-channel connectors require an exact type match or a shared category-scoped compatibility group. If either endpoint is a channel of a multi-channel connector, its shell type does not restrict the other endpoint's connector type; actual channel direction and category still apply. This represents an independently routed channel, not a verified physical shell mating or pinout.

Default connector assignments follow the maintained operator baseline. VIDEO includes BNC, Micro BNC, and SDI DIN. Audio includes BNC, XLR, PL, RCA, RJ45, DB25, MADI BNC, MADI Fiber, and SFP. Network includes RJ45, SFP, and Fiber; Reference and RF use BNC; Control uses GPIO and RJ45; and AV uses DVI. MiniDIN, HDMI, and Other remain available in the global connector catalog without default category assignments.

The default Video connector group exists with no members. The default Audio connector group contains XLR, PL, and RCA. An empty group does not make differing single-channel connector types compatible.

Cable numbers use a minimum three-digit `PREFIX-001` format. Examples include `V-001`, `A-021`,
`N-100`, `RF-001`, `V-1023`, and `V-10000`. Current-format stored numbers with four or more digits remain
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
- `mode`: `single` or `multi`
- `channelCount`: positive integer; exactly one for single and at least two for multi

Names are trimmed and case-insensitively unique in the global catalog. The catalog stores connector capacity, not a signal protocol or direction; DB25 defaults to eight independently routable channels. Users may add connector names such as D15 or D47 with their desired capacity. Mode/capacity edits are blocked while any I/O uses the connector. Renaming or icon changes preserve its ID and topology.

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

Compatibility group names are unique within a category. They permit differing single-channel connector types assigned to that category. Multi-channel child connections follow category/direction rules and do not assert physical shell mating.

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

## CableType

Fields: `id`, `categoryId`, `name`, `isGeneral`.

Names are trimmed and case-insensitively unique within a category. Every category has exactly one protected General type, created with the category. General means physical specification unspecified. It does not bypass category or connector validation. Type category membership is immutable; referenced types, including references from retired cables, cannot be deleted. Renaming preserves the ID. There is no connector-specific restriction list, length, manufacturer field or electrical suitability model in this release.

## FrameType

Fields: `id`, `name`.

Frame family names are nonempty and case-insensitively unique. Defaults are openGear, LYNX, Evertz, Generic and Calrec modular I/O. Assignment matches stable family IDs exactly. Generic is not a wildcard. Referenced families cannot be deleted. These project-local entries are editable; a locked vendor collection is deferred.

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

Devices use `kind: device | terminal_block | frame`. Required shared fields:

- Identity/metadata: `id`, `name`, `categoryId`, `status`, `notes`, `createdAt`, `updatedAt`.
- Location: `locationId`, nullable `subLocationId`.
- Presentation/placement: `labelPrefix`, `mountType: rack | non_rack | virtual | frame`, nullable `rackId`, `rackSizeRu`, `rackBottomRu`.
- Equipment: `equipmentType: standalone | frame_card`, nullable `frameTypeId`, nullable `slotCount`, positive `slotSpan`, nullable `frameId`, nullable `frameStartSlot`.

Standard devices and frames additionally contain `code`, `manufacturer`, `model`, and `role`. Terminal blocks omit these fields; current imports reject them on a TB.

Ordinary standalone devices and terminal blocks have no frame family, no slot count or assignment, and `slotSpan: 1`. A location is required even for unassigned, virtual and non-rack equipment. Folder membership must belong to that location. Standard rack unassignment clears rack ID/bottom RU and preserves mount height and identity. TBs stay rack-mounted, require rack/bottom RU and have fixed height one.

A frame is `kind: frame`, `equipmentType: standalone`, has a valid family and positive `slotCount`, span one and no parent frame/slot assignment. It supports ordinary equipment metadata, optional rack placement and its own port groups. Frames cannot contain frames or be assigned as cards.

A card is `kind: device`, `equipmentType: frame_card`, has a valid family, positive `slotSpan`, null `slotCount` and no independent rack ID, RU position or RU height. Unassigned cards use non-rack mounting, keep their location/folder and may have planned wiring. Assignment sets `frameId`, positive 1-based `frameStartSlot`, mounting `frame`, and copies the frame location/folder. Consecutive occupied slots must fit and not overlap another card; family IDs must match exactly. Effective rack context derives from the frame and does not allocate duplicate RU.

Moving or unassigning a card preserves its device/port IDs, cables, labels and numbering. Moving a frame or its rack propagates valid location/folder context to installed cards atomically; installed cards cannot be moved independently through location/rack workflows. Occupied frames cannot be deleted. Family/capacity edits are blocked if they would invalidate installed cards. Replacing a card means unassigning/deleting one identity and assigning another; wiring is never implicitly transferred.

In Planning, standard-device deletion removes its groups, ports, device-owned planned cables and allocated ranges, and removes attached View references. Surviving owner cables reset to planned; their category/type metadata survives. Released allocations may be reused, while reserved gaps remain blocked. Empty frames use the same source-safe topology cleanup. TB deletion preserves surviving owner slots; TB edits retain IDs by face/index, append matching ports on count increase, and reject removing referenced ports.

## ProjectView

Views are project-owned presentation records. Standard-device row/anchor rules also cover frame cards and frame-owned I/O; the names-only slot layout belongs exclusively to the Frame workspace. They arrange live references to existing devices, terminal blocks, and racks on an ISO page and store drawing-only annotations. A View never owns or copies engineering records and cannot create, remove, renumber, connect, or disconnect ports or physical cables.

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
- `direction`: summarized `input`, `output`, `bidirectional`, `mixed`, `rear`, or `front`
- `categoryId`
- `connectorTypeId`
- `count`: total generated channel count
- `connectorCount`: physical connector quantity
- `portLabelPattern`
- `devicePortLabelPattern`: string or `null`
- `devicePortLabelMode`: `pattern` or `manual`
- `cablePrefix`
- `firstCableNumber`
- `lastCableNumber`
- `numberingRangeIds`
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

Standard devices and frames may use uniform input/output/bidirectional groups or `mixed` groups. Every actual Port retains input/output/bidirectional direction. All channels share the interface category and parent connector reference. Expansion is connector-major then channel-major: two eight-channel connectors produce 16 ordered channels. `count = connectorCount * ConnectorType.channelCount`; physical identity is group ID plus connector index. No separate trunk cable or fitted connector type is assigned to a child channel.

Terminal blocks use exactly one rear and one front group with matching count, category and connector type, and support single-channel connectors only. Production protects existing interfaces and labels. Additional interfaces may be appended on devices and frames. Use Planning or Upgrade to edit existing topology.

Both terminal-block groups always use `createPlannedCables: false`, null first and last numbers and empty range lists, and ports with `plannedCableId: null`.

PortGroup allocation semantics are mode-specific:

- If `createPlannedCables` is `true`, `firstCableNumber`, `lastCableNumber`, and `numberingRangeIds` must be set. Each ID must reference an allocated ledger range, generated ports must link to planned cables, and planned cable numbers must be covered by those ranges.
- If `createPlannedCables` is `false`, `firstCableNumber` and `lastCableNumber` must be null and `numberingRangeIds` must be empty. Generated ports must keep `plannedCableId` as `null`, no planned cables are created, and no cable ledger allocation is made.

`colorOverride` is either `null` or a `#RRGGBB` display color. `null` means the group inherits its category color.

## Port

Fields:

- `id`
- `deviceId`
- `portGroupId`
- `index`: 1-based position in the complete interface
- `connectorIndex`: 1-based physical connector within the interface
- `channelIndex`: 1-based channel within that connector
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

- `categoryId`
- `cableTypeId`
- `id`
- `number`
- `prefix`
- `index`
- `status`: `planned`, `connected`, `standby`, or `retired`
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

Terminal block ports never generate planned cables or reserve numbering ranges. Connecting two TB front ports allocates one cable number from the category default prefix at connection time. Disconnecting releases the patch in Planning and permanently retires it in Upgrade.

Connected cables use `sideAEndpoint` and `sideBEndpoint` as neutral physical ends. The selected port is side A and the target is side B. When both ports have planned numbers, the lower normally becomes `connected` and the other becomes `standby`. Replacement slots have priority. A retained rerouted cable can be owned by the connection independently of both port reservations.

Cable category must resolve and match every known endpoint channel. The selected cable type must belong to that category. New allocations use the category's General type; assignment is edited only in the Cables workspace for planned/connected records. Retired rows retain read-only type history. A cable's category/type stays attached to its numbered record through connect, retirement, reconnect and disconnect. When lower-number ownership wins a connection, its type wins as well; the standby record retains its previous choice. Type changes never renumber or alter connectivity.

Endpoint categories and parent connector assignments must agree. Single-to-single uses exact type or category compatibility group; multi-channel endpoints use the channel rules described under Settings.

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

Port groups own ordered runs of allocated indices. A group can have multiple runs, for example V-021 to V-040 and V-125 to V-144. `numberingRangeIds` resolves these in port order. The summary fields give the first and last slot and cannot be used to infer coverage. Each connection-owned or retired cable owns one allocation with the cable ID as owner and `ownerType` of `connection` or `retiredCable`.

Explicit reserved gaps survive every mode transition. Planning repacks affected prefixes, preserving cable IDs independently of their display numbers. In Production and Upgrade no existing cable number can be reassigned. Upgrade retires withdrawn numbers, clears their endpoint ownership and immediately gives surviving AUTO channels new slots. Reset to Planning removes retired allocations.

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

Browser import, startup recovery, CLI validation and fixture checks share the current-only import pipeline: syntax parsing, safe version inspection, exact current JSON Schema validation and relational validation. No migration or default insertion occurs. Structural errors reject file import and preserve the working project. Structurally valid relational errors remain inspectable validation issues.

All project engineering and View data use the same compact autosave key, `studiowire.io.project.current`. No legacy keys are read. A valid current active record restores normally. An unsupported/corrupt record, including an empty stored string, remains byte-for-byte untouched. A read/access failure also blocks automatic writes because existing contents cannot be assessed.

Recovery information and the overwrite guard are transient state outside `ProjectRoot`. The top-bar recovery dialog downloads readable original contents without parsing/reformatting; unreadable contents require restoring storage access/reloading or explicit replacement. New Project, Load Sample and successful Import can change the working project but preserve the guard. Only the explicit acknowledgement and Replace stored project and resume action removes the guard. Quota/security/read/write errors remain controlled; in-memory project JSON export stays available.
