# StudioWire IO Validation Rules

## Lifecycle and numbering — 0.2.11.00

New projects start in Planning. Only dedicated transitions may change mode. Production permits additions, initial assignment of additions, unused-port connections, administrative project metadata and presentation. Existing engineering changes require Upgrade. Errors block freezing and completing. Discard restores the exact Production state. Reset to Planning releases retired numbers, clears reports and repacks live allocations around explicit reserved gaps.

- `upgrade-baseline-invalid` and `upgrade-report-invalid` reject imports with unusable lifecycle data and preserve the original autosave for recovery. Validate the reconstructed Production project independently, verify its checksum, and enforce unchanged installed numbers, existing retirements and reserved gaps.
- `port-group-allocation-invalid`, `cable-allocation-invalid`, `numbering-range-coverage-invalid` and `ledger-availability-invalid` identify inconsistent range order, invalid owners or cable status, incomplete coverage, and ambiguous or incorrect ledger availability.
- `port-group-allocation-invalid`, `cable-allocation-invalid`, `numbering-range-coverage-invalid` and `ledger-availability-invalid` identify inconsistent slot order, ownership, range coverage and prefix availability.
- Number uniqueness is numeric per prefix, regardless of padding. Validate all planned, connected, standby and permanently retired records against nonoverlapping allocations. A retired cable is unowned by ports, immutable and unavailable. Standby requires a port whose connection uses another allocation. Group range IDs in port order must cover each AUTO slot. Non-AUTO groups have no ranges.
- Planning recalculates affected prefixes in stored device, interface, connector and channel order. Production and Upgrade allocate fresh numbers without shifting existing allocations. Destructive edits are atomic. Upgrade removal retires the broken link and associated inactive reservations and immediately replenishes surviving AUTO ports. Only a confirmed direct reroute can preserve one compatible existing cable. Clearing or deleting permanently retires it. Unchanged topology, anchors and compatible links survive ordinary edits.

## Frame Drag And Grouped Presentation — 0.2.10.5

Frame drops use exact-family, slot-span, occupancy and capacity rules against the latest project. Empty/self-slot moves preserve the grabbed offset and may overlap the card's former slots. A drop onto one other installed card exchanges the two original starting slots in one transaction, with both existing spans preserved. Validate both destinations together: bounds, family, mutual overlap and any third-card occupancy. Reject invalid swaps with neither card changed. Stale source/target snapshots, foreign payloads, canceled gestures and out-of-frame drops cannot commit. Grouped device-body labels and connector icons remain presentation-only; channel IDs, numbering, directions and View anchors retain their normal validation. Frame folder expansion likewise cannot mutate engineering data.

Validation runs against `ProjectRoot` and returns `ValidationIssue[]`. It stores issues only when invoked through the application's Validate action; validation itself does not repair topology or mutate the supplied project.

Project imports accept only current `0.2.11.00`, templates only independent current `0.4.0`. Syntax, version and exact structural validation precede relational validation. No defaults, legacy-field stripping or migration hides malformed payloads. Structural rejection preserves the working project; relational issues on structurally valid data remain inspectable.

Rejected active autosaves remain unchanged and recovery blocks writes, including after New Project, Load Sample and Import. Read/access failures also block overwrite; only explicit acknowledged replacement resumes it. Readable original contents download without parsing or formatting.

Port label generation resolves `{I/O NAME}` and its supported `{NAME}` alias from the parent `PortGroup.name`. Device metadata changes must not alter labels that use either interface-name token. `{DEVICE}` remains the explicit token for patterns that use the device label prefix, and `{0}` is the unpadded 1-based index. Device-port presentation labels are validated independently and never change `Port.label` or cable data.

## Device Collection Rules

Bundled device templates are validated independently from project JSON. Current templates require schema `0.4.0`; older versions are rejected without migration. Template paths must be `collections/devices/<Manufacturer>/<Category>/<Model>/*.studiowire-device.json`. Path manufacturer, category, and model segments must match the template metadata after trimming and case folding. A collection may contain only one entry for each normalized manufacturer/category/model combination.

Template objects reject unknown properties. This prevents project IDs, placement data, cable prefixes, cable numbers, allocations, planned cable references, and cable records from entering the collection format.

Compatibility validation reports all mismatches before a template can fill Add Device. Category and connector names are matched after trimming and case folding. A template is incompatible when a required category or connector is missing or ambiguous, when a connector is not assigned to the required category, or when the matched category has no configured project cable prefix. Compatibility additionally requires matching expected connector mode/capacity and resolving any card family by semantic name. Counts, ordered channel directions and summarized direction must agree. Compatibility does not modify Settings or partially load templates.

## Implemented Rules

- `duplicate-object-id`: object IDs must not collide across project data objects.
- `duplicate-cable-number`: cable numbers must be unique per project.
- `planned-cable-duplicate`: planned cables must not duplicate another planned cable number.
- `cable-number-format-invalid`: cable numbers must use uppercase `PREFIX-001` formatting with at least three digits; current-format values with four or more digits remain valid.
- `cable-index-mismatch`: `Cable.prefix` and `Cable.index` must match the parsed cable number.
- `duplicate-cable-prefix-value`: cable prefix values must be unique.
- `invalid-cable-prefix-format`: cable prefixes must contain uppercase letters only.
- `category-default-prefix-missing`: category default cable prefixes must exist in settings.
- `category-color-invalid`: category colors must use `#RRGGBB` format.
- `duplicate-category-name`: category names must be unique.
- `empty-category-name`: category names are required.
- `connector-group-category-missing`: connector groups must reference an existing category.
- `duplicate-connector-group-name`: connector group names must be unique within a category.
- `empty-connector-group-name`: connector group names are required.
- `category-connector-assignment-category-missing`: category connector assignments must reference an existing category.
- `category-connector-assignment-connector-missing`: category connector assignments must reference an existing connector type.
- `duplicate-category-connector-assignment`: a connector type can be assigned only once to one category.
- `connector-group-member-group-missing`: connector group members must reference an existing connector group.
- `connector-group-member-connector-missing`: connector group members must reference an existing connector type.
- `connector-group-member-unassigned-connector`: connector group members must use connectors assigned to the group's category.
- `duplicate-connector-group-member`: a connector type can be listed only once in one compatibility group.
- `duplicate-connector-type-name`: connector type names must be unique in the global connector catalog.
- `empty-connector-type-name`: connector type names are required.
- `connector-icon-key-invalid`: connector icon keys must use one of the fixed in-app CSS-drawn connector icon tokens.
- `unknown-category`: device, port group, and port category references must exist in settings.
- `unknown-connector-type`: port group and port connector type references must exist in settings.
- `port-group-connector-not-assigned-to-category`: port group connector types must be assigned to the port group category.
- `port-connector-not-assigned-to-category`: port connector types must be assigned to the port category.
- `unknown-cable-prefix`: port group, cable, and numbering ledger prefixes must exist in settings.
- `duplicate-location-name`: location names must be unique after trimming and case folding.
- `view-name-required`: View names must contain non-whitespace text after trimming.
- `duplicate-view-name`: View names must be unique among Views after trimming and case folding; they do not share the location or project-item namespace.
- `duplicate-view-placement-source`: one View may contain an exact device or rack source only once.
- `view-placement-device-missing`: a device placement must reference an existing standard device or terminal block.
- `view-placement-rack-missing`: a rack placement must reference an existing rack.
- `view-line-placement-missing`: both endpoints of a View line must reference placements in the same View.
- `view-line-port-missing`: a port endpoint must reference a port that still exists on its placed source device.
- `view-line-port-invalid`: a port endpoint must resolve to a rendered row of a device/card/frame-I/O placement; TB/rack/missing-source/empty-row anchors are invalid.
- `view-line-range-missing`: an I/O Range endpoint must reference an annotation that still exists in the same View.
- `view-line-range-invalid`: an I/O Range endpoint must match its placement and resolve to valid rendered rows on a standard device.
- `view-line-self-reference`: a View line must connect two different placements; parallel lines between the same pair remain valid.
- `view-line-style-invalid`: line color, width, label orientation, and normalized label position must use the fixed supported values and finite `0..1` range.
- `view-line-flex-invalid`: each non-null Flex path ID must be non-empty and identify exactly four consecutive waypoints in one line; those points must form a non-zero orthogonal U-shaped detour that returns to one source axis. Flex groups cannot overlap or nest.
- `view-port-range-placement-missing`: an I/O Range must reference a device/card/frame-I/O placement in the same View.
- `view-port-range-port-missing`: both I/O Range endpoint ports must still exist on the referenced source device.
- `view-port-range-invalid`: both endpoints must resolve to the selected rendered side of the standard device.
- `view-port-range-overlap`: I/O Ranges on the same placement side cannot share a rendered row; opposite sides are independent.
- `view-geometry-invalid`: View coordinates must be finite, placement scale must be from 0.25 through 3, canonical manual line routes must remain orthogonal with horizontal terminal legs, every waypoint must have a valid nullable Flex ID, and annotation dimensions must be positive. Invalid imported manual control points must never render a diagonal segment; the safe canonical resolver supplies orthogonal elbows while validation reports the stored defect.

The Fix 3 View-wide Device Size UI offers only scale values `0.7`, `0.8`, `0.9`, and `1`. This is an operator constraint, not a tighter import rule: older or externally authored placement scales from 0.25 through 3 remain structurally valid and renderable, and the preset control can normalize mixed device scales.

- `view-item-outside-page`: a placement, Text/Area extent, derived I/O Range brace/label extent, resolved line route, or configured line-label extent outside the selected ISO page is reported as a warning; format changes retain the stored coordinates. Placement bounds use current live source content and the same natural-size formulas as the editor: device/TB rows are derived from ordered port presentation data, racks use current RU height, and dangling sources use the 60 x 30 mm missing-source placeholder. Source growth may therefore introduce a warning without changing stored View geometry.

The `0.2.9.06` populated-format predictor reuses these same bounds, endpoint, route, and label calculations against the requested target page. It does not mutate or validate history: selection, preview state, and the transient 50-entry View-canvas undo/redo stacks are UI-only and never enter project JSON.

- `duplicate-project-item-name`: folders, racks, standard devices, and terminal blocks share one unique trimmed, case-insensitive name namespace.
- `sub-location-without-location`: folders must reference an existing location.
- `sub-location-name-required`: folder names are required.
- `rack-without-location`: rack `locationId` must reference an existing location.
- `rack-height-positive`: rack height must be a positive integer.
- `rack-name-required`: rack name is required.
- `rack-sub-location-missing`: rack `subLocationId` must reference an existing folder when set.
- `rack-sub-location-location-mismatch`: a rack folder must belong to the rack's main location.
- `device-name-required`: device name is required.
- `device-code-required`: standard device code is required.
- `terminal-block-rack-mounted`: terminal blocks must be rack-mounted.
- `terminal-block-size-fixed`: terminal blocks must be fixed at 1 RU.
- `device-without-location`: every device and terminal block must reference an existing location.
- `device-sub-location-missing`: device `subLocationId` must reference an existing folder when set.
- `device-sub-location-location-mismatch`: a device folder must belong to the device's main location.
- `device-references-missing-rack`: a device with a rack reference must point at an existing rack.
- `rack-mounted-device-without-rack`: rack-mounted devices must reference a rack.
- `rack-location-device-location-mismatch`: rack-mounted devices must be in the same location as their rack.
- `rack-mounted-device-invalid-bottom-ru`: rack-mounted devices require a positive bottom RU.
- `rack-mounted-device-invalid-size-ru`: rack-mounted devices require a positive rack size.
- `rack-mounted-device-exceeds-rack-height`: rack-mounted devices must fit within rack height.
- `rack-ru-overlap`: rack-mounted devices in the same rack must not overlap rack units.
- `port-group-count-mismatch`: generated ports must match `PortGroup.count`.
- `port-group-count-positive`: port group count must be positive.
- `port-group-color-override-invalid`: port group color overrides must be `null` or `#RRGGBB`.
- `port-group-device-label-pattern-invalid`: a non-null Device Port Label Pattern must contain non-whitespace text.
- `port-group-device-label-mode-invalid`: device-port label mode must be `pattern` or `manual`.
- `port-group-device-label-pattern-overrides`: pattern-mode groups must not retain manual port overrides.
- `port-group-device-label-manual-incomplete`: every port in a manual group must contain one non-empty presentation-label override, and no foreign port may be included.
- `device-invalid-port-direction`: standard-equipment groups use input, output, bidirectional or mixed; actual child channels never use mixed.
- `terminal-block-face-groups-required`: terminal blocks must have exactly one rear and one front group.
- `terminal-block-invalid-port-direction`: terminal block groups and ports must use rear or front.
- `terminal-block-face-mismatch`: terminal block rear and front groups must have matching count, category, and connector type.
- `terminal-block-planned-cables`: neither terminal-block face may allocate planned cables or retain planned numbering fields.
- `port-without-parent-device`: each port must reference an existing parent device.
- `port-without-parent-port-group`: each port must reference an existing parent port group.
- `port-group-numbering-range-missing` requires each saved allocation run to resolve in the ledger.
- `port-group-numbering-range-reserved-gap`: port groups must reference allocated ranges, not reserved gaps.
- `port-group-planned-cables-first-required`: planned-cables port groups require `firstCableNumber`.
- `port-group-planned-cables-last-required`: planned-cables port groups require `lastCableNumber`.
- `port-group-planned-cables-range-required`: planned-cables port groups require `numberingRangeIds`.
- `port-group-planned-cable-count-mismatch`: planned-cables port groups must have one linked planned cable per generated port.
- `port-group-port-missing-planned-cable`: every port in a planned-cables group must have `plannedCableId`.
- `port-group-planned-cable-outside-range`: planned cable numbers must be covered by the port group's allocated ledger range.
- `port-group-no-planned-cables-has-allocation` requires null first and last numbers and an empty `numberingRangeIds` array for groups without AUTO numbering.
- `port-group-no-planned-cables-port-linked`: ports in no-planned-cables groups must not have `plannedCableId`.
- `port-group-no-planned-cables-cable-reference`: planned cables must not reference ports from no-planned-cables groups.
- `cable-linked-to-missing-port`: device-port and terminal-block-port cable endpoints and port planned cable links must resolve.
- `planned-cable-port-backlink-mismatch`: planned cables with device-port or terminal-block-port endpoints must have a matching `Port.plannedCableId`.
- `planned-cable-missing-port-endpoint`: a port's planned cable must reference that port as source or destination.
- `planned-output-cable-source-mismatch`: output planned cables must use the output port as source.
- `planned-input-cable-destination-mismatch`: input planned cables must use the input port as destination.
- `planned-bidirectional-cable-source-mismatch`: bidirectional planned cables use the bidirectional port as side A.
- `planned-cable-label-middle-mismatch`: planned cable `labelMiddle` must equal `Cable.number`.
- `planned-cable-label-top-mismatch`: planned output and bidirectional cable `labelTop` must equal the source endpoint label.
- `planned-cable-label-bottom-mismatch`: planned input cable `labelBottom` must equal the destination endpoint label.
- `connected-cable-endpoints-required`: connected cables must reference two different project ports.
- `connection-category-mismatch`: connected cable endpoints must share a category.
- `connection-connector-group-mismatch`: differing single-channel connector types require one category-scoped compatibility group; multi-channel child endpoints use category/direction compatibility instead of shell mating.
- `connection-segment-invalid`: a connected cable segment must be valid for the selected endpoint directions/faces.
- `multiple-active-connections`: one port must not have more than one active connected cable.
- `connection-chain-direction-invalid`: a resolved chain through terminal blocks must not link incompatible standard device port directions.
- `allocated-range-without-owner`: allocated numbering ranges must have owner type and owner ID.
- `ledger-next-suggested-positive`: ledger `nextSuggested` must be a positive integer.
- `ledger-next-suggested-available`: ledger `nextSuggested` must not fall inside an allocated range or reserved gap.
- `numbering-range-positive`: numbering range `from` and `to` values must be positive integers.
- `numbering-range-to-before-from`: numbering range `to` must be greater than or equal to `from`.
- `numbering-range-prefix-mismatch`: numbering range prefix must match the parent ledger prefix.
- `overlapping-numbering-ledger-ranges`: ranges in the same ledger must not overlap.
- `planned-cable-without-ledger-range`: planned cables must be covered by an allocated ledger range.
- `reserved-gap-reused`: reserved gap numbers must not be used by cables or allocated ranges.

## Engineering Model Rules

| Code                                   | Requirement                                                                                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connector-channel-count-invalid`      | Single-channel capacity is one; Multi-channel capacity is a safe integer of at least two.                                                                                         |
| `connector-topology-count-mismatch`    | Total channels equal physical connector count times capacity and generated child count.                                                                                           |
| `connector-direction-summary-mismatch` | Parent direction summarizes the ordered child directions, including Mixed when needed.                                                                                            |
| `connector-channel-membership-invalid` | Child indices are contiguous in connector-major/channel-major order and category/connector references match the parent interface.                                                 |
| `device-invalid-channel-direction`     | Device/card/frame channels use input, output or bidirectional.                                                                                                                    |
| `terminal-block-multi-connector`       | TBs support single-channel connectors only.                                                                                                                                       |
| `cable-type-category-missing`          | A cable type references an existing category.                                                                                                                                     |
| `cable-type-name-invalid`              | Type name is nonempty and unique within its category after trim/case folding.                                                                                                     |
| `cable-type-general-invalid`           | General is exactly the protected category default; ordinary entries cannot masquerade as General.                                                                                 |
| `category-general-cable-type-required` | Each category has exactly one General type.                                                                                                                                       |
| `cable-category-missing`               | Cable category resolves even when retired endpoints are unknown.                                                                                                                  |
| `cable-type-category-mismatch`         | Selected type resolves in the cable category.                                                                                                                                     |
| `cable-endpoint-category-mismatch`     | Every known endpoint channel shares the cable category.                                                                                                                           |
| `frame-type-name-invalid`              | Frame family names are nonempty and unique after trim/case folding.                                                                                                               |
| `frame-configuration-invalid`          | Frame/card family, equipment kind, slot capacity/span, mounting and assignment are coherent; installed cards match family, fit without overlap and inherit frame location/folder. |

All catalog IDs participate in project-wide duplicate-ID checks. Channel occupancy is per Port: modifying one connection leaves sibling channels intact. No physical pin assignments, electrical checks or duplicate trunk allocations exist.

UI/domain commands reject deleting referenced cable/frame types, editing mode/capacity of a referenced connector, deleting occupied frames, or changing frame family/capacity so existing cards become invalid. Catalog name/icon edits preserve IDs; cable type assignment preserves numbering, endpoints and View data. Retired cable type rows are read-only and retain history. Slot moves/unassignment preserve device/port identity, wiring and allocations; replacement never transfers them to another identity.

## Numbering Rules

Cable numbers are unique project data. Allocating a later first number creates a `reserved_gap` range for skipped numbers, and the UI asks for confirmation before committing that reservation.

When a port group has `createPlannedCables` set to `false`, StudioWire IO does not allocate ledger ranges, does not create reserved gaps, and does not generate planned cables for that group.

Reserved gaps remain unavailable. In Planning, deleting a standard device removes that device's owned allocated ranges and planned cables, so those released cable numbers can be suggested and reallocated again.

Terminal-block creation allocates no planned cable numbers for either face. A TB front-to-front patch without a planned owner allocates one connection-owned category number at connection time and retires it on Upgrade disconnect.

When a connection is created, at least one selected endpoint must already have a planned cable slot. If both selected endpoints have planned cable numbers, the lower cable number becomes the active `connected` cable and the higher number is marked `standby`.

Connection endpoints share a category and both parent connectors are assigned to it. Two simple endpoints require an exact connector match or shared category group. Multi-channel endpoints are routed channels and do not require shell-type equality; actual channel direction still applies. This performs no pin/electrical verification.

## UI Behavior

The TopBar Validate button runs the same validator used by the CLI tools and stores issues in `project.validationIssues`. The bottom validation panel groups issues by severity and selects the related project object when possible.
