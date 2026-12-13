# StudioWire IO Product Spec v0.2.11.00

StudioWire IO v0.2.11.00 is the current local, frontend-only broadcast engineering project editor. The application edits structured project data and validates that data before it is saved or exported as JSON.

Drawings, spreadsheets, and CAD artifacts are not source documents. They are generated views or future v0.3.0.0 exports of the project data.

## Project modes

The header shows the current project mode and its available transitions. Project approval status is independent. Pending form edits must be resolved before switching. A confirmation applies only to the reviewed project. The editor offers a JSON backup and rejects invalid transitions. Views and administrative project information remain editable throughout.

| Mode       | Equipment and wiring                                                                                                                                                                                             | Numbering                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Planning   | Add, edit, reorder or remove I/O and equipment. Confirm destructive changes.                                                                                                                                     | Recalculate affected prefixes in saved device, interface, physical connector and channel order. Skip explicit reserved gaps.    |
| Production | Add equipment, append interfaces, place new additions, specify new cables once and wire free ports. Start Upgrade to change installed equipment, labels, occupied links, placement or existing type assignments. | Freeze existing allocations. New channels receive unused numbers.                                                               |
| Upgrade    | Edit installed equipment, resize existing interfaces, replace devices and review rewiring against the Production project.                                                                                        | Keep existing numbers. Allocate new runs for growth. Retire removed numbers for the rest of Production and all future Upgrades. |

New projects start in Planning. Starting Production accepts the design. Start Upgrade captures the current Production state, including additions since the previous acceptance. Completing an Upgrade validates the result, returns to Production and keeps the latest dated report. The cycle can repeat. Discarding an Upgrade restores the exact original project, including settings, Views and the previous report. Discard is intended for work that has yet to be performed physically.

For a correction or test, an acknowledged reset from Production to Planning removes retirement history and the last report, then repacks live allocations around reserved gaps. A normal switcher replacement uses Upgrade. Delete the previous switcher, add the new hardware and reconnect it. Even if the name matches, the report identifies two distinct devices.

### Wiring and change review

An AUTO channel keeps a reservation when the opposite end supplies the active cable. Its status is standby. In Upgrade, breaking a link retires the active cable and affected standby reservations. Surviving AUTO channels receive new numbers immediately, with priority on reconnection. Removing temporary equipment also retires its numbers.

During a direct Upgrade reroute, review both occupied ends, the resulting free ports and the retirements. Choose one compatible existing physical cable to keep its identity, type, number and notes, or request a fresh one. Cancellation leaves both links intact. Once disconnected or deleted, a retired cable cannot be selected again.

Upgrade Changes compares the current hardware and wiring to the start of the Upgrade. Review additions, removals, modified interfaces and channel labels, connections, reroutes, cable types and permanent retirements. Changes undone before completion disappear from the comparison unless a number remains retired. Filter by device, change type, prefix or number. Open surviving sources and inspect the saved details for removed ones. Catalog, location, rack and slot placement, View and project metadata changes participate only in rollback.

## Engineering model and existing workspaces

Version `0.2.10.3` completes the engineering-model phase: configurable multi-channel physical connectors, per-channel wiring and cable numbers, category-specific physical cable types, and modular frames/cards with slot/family validation. The model stops at channel level; it does not model pins or electrical suitability.

Project Views remain persistent presentation data inside normal project JSON. Their manual lines cannot create, remove, connect, disconnect or renumber engineering records. Existing orthogonal routing, Flex paths, canvas history and shared live rendering remain available.

Version `0.2.10.4` refines the engineering UI. Multi-channel equipment shows the catalog connector icon at the shared fan-out origin, without individual channel ordinal text. Its body shows one centered I/O-name/channel-range label for each physical connector and side, such as `AUDIO OUT 1–8`; mixed-direction subsets list their actual channels. Individual cable numbers, pickers, logical ports and drawing anchors remain intact. Single-channel presentation is unchanged.

The frame enclosure contains its `[Frame Type] Frame name` header and separator above slot numbers. One card box spans its occupied slot width. Dragging onto an empty/self slot previews a full-span move preserving the grabbed offset. Dropping onto another installed card proposes exchanging their original starting slots, preserving both spans. Both complete resulting spans must fit, avoid each other and all third cards, and remain compatible; invalid swaps reject atomically. No cards are shifted or disconnected. Properties remain an alternative to ordinary dragging. Cancellation, stale sources/targets and foreign payloads leave engineering records unchanged.

Version `0.2.10.5` places recovery/export controls in a responsive top-bar action area that cannot overflow or clip the logo. Its recovery dialog uses a compact content-sized layout, an aligned normal-sized acknowledgement checkbox, scrolling content when needed and a pinned action footer. Shared multi-channel connectors retain accessible identities without visible DB25/# text; D-sub icons are enlarged and rotated 90 degrees on the device border. Frames appear as folder-like expandable navigator branches containing their installed cards. Unassigned cards remain direct location/folder items; expanding/collapsing does not change equipment data.

Load Sample always loads the bundled current-iteration engineering example, including frames/cards, multi-channel audio, mixed GPIO, cable types and drawing Views. Each development iteration must refresh this example and its checked JSON; external files are not needed.

## Application Layout

### Top Navbar

The top navbar provides project-level actions and status:

- StudioWire IO logo/name.
- Current project name.
- New project.
- Load sample project.
- Import JSON.
- Export JSON.
- Validate.
- Settings.
- Current status message.

The navbar must not contain authentication, cloud sync, or multi-user controls in the current local-only release line.

### Left Tree

The left tree is the primary project navigator. It shows the hierarchy of:

- Project settings.
- Locations.
- Folders within locations.
- A mixed list of racks, frame branches, unassigned cards, devices, and terminal blocks under each location or folder; installed cards appear once beneath their owning frame.
- A separate flat Views section that is independent from Locations and remains visible when no locations exist.

Selecting an item in the tree opens it in the center workspace and exposes editable fields in the right inspector.

The Locations section includes an Add Location action using the standard app modal layout. Each location branch includes Add Rack, Add Device, Add Frame, Add Folder, and Add TB actions. Racks, devices, and terminal blocks can be dragged between folders or back to the parent location when the move is valid. The Views section provides Add View plus per-View Rename and Delete actions without participating in location drag/drop.

### Center Workspace

The center workspace is the main editing area. It presents the currently selected project object in a focused view:

- Project dashboard summary.
- Settings editor.
- Location summary.
- Rack layout summary.
- Canvas-first rack, device, terminal-block, cable, and project views over structured project data.
- A page-bound View workspace with exact A3/A4 portrait or landscape dimensions, a fixed 2.5 mm grid, and zoom, reset, Fit Page, and Fit Width controls.

The workspace should prefer structured tables, forms, and generated technical views over freeform drawing source documents.

### Right Inspector

The right inspector edits properties for the selected object. It should show only fields that belong to the selected object type in the current data model.

Examples:

- Project metadata and settings.
- Location name and description.
- Folder name, description, contained-item counts, and guarded deletion.
- Rack name, height, numbering direction, assigned device list, and standard-device rack unassign controls.
- Device name, code, manufacturer, model, role, notes, location, folder, rack placement, and rack units.
- Mode-aware cable allocation previews, including separate ranges for a single interface.
- View name, Notes, page size, orientation, canvas counts, and guarded deletion. When a View placement is selected, the same Inspector switches to its View-only presentation label, virtual-grid coordinates, direct source opening, and source-safe removal.

Object inspectors use one compact, continuous accordion. One parent section is open at a time, nested Device I/O sections may be opened independently, content scrolls within the inspector, and Save/Delete actions remain visible. Dirty inspector navigation is guarded by Save, Discard, and Cancel. Locations, folders, and racks are deleted only when no child objects reference them. Device and TB deletion safely removes owned topology according to the active mode.

The inspector must not invent fields that are not documented in `DATA_MODEL.md`.

### Bottom Validation Panel

The bottom validation panel shows current validation issues for the project:

- Severity.
- Rule code.
- Human-readable message.
- Affected object ID.

Selecting an issue should navigate to the affected object when possible.

## Project Settings

Project settings define global configuration used by the rest of the project:

- Project info.
- Categories.
- Global connector catalog.
- Category connector assignments.
- Category-scoped connector compatibility groups.
- Cable prefixes.
- Cable numbering ranges.
- Numbering ledger behavior.
- Frame families, with project-local add/rename/delete and reference guards.
- Cable types under vertical category tabs, with a protected General default in each category.

Settings are project data included in JSON import/export. Tabs are Project, Connectors, Categories, Connector Groups, Frames and Cables. Imports use syntax, current-version, strict structural and relational validation; failed structural imports preserve the open project. No migration is performed.

New projects start with the maintained operator settings baseline: VIDEO, Audio, Network, Reference, RF, Control, and AV categories; V, A, N, R, RF, C, and AV cable prefixes; the global broadcast connector catalog including DVI; the documented category assignments; an empty Video connector group; an Audio connector group containing XLR, PL, and RCA; 48 RU racks; and `PREFIX-001` cable labels with a three-digit minimum.

Connector icons are fixed CSS-drawn in-app symbols selected by `iconKey`; users do not upload connector images or provide SVG/path assets. Category colors are editable hex values and may be overridden per I/O interface for drawing presentation.

## Locations

Locations represent physical places such as rooms, control rooms, machine rooms, studios, or equipment areas.

Each location has a stable ID, display name, and description. Every device and terminal block must reference a valid location, including virtual and non-rack devices.

Folders are organizational containers inside one location, such as a front table, back table, sound room, CCU/VTR room, or a rack group inside a control room. Racks, devices, and terminal blocks may be assigned to a folder or left directly under the parent location.

## Racks

Racks belong to locations and define physical rack capacity.

Each rack has:

- Stable ID.
- Location ID.
- Folder ID, stored as `subLocationId`, or `null`.
- Name.
- Rack height in rack units.
- Numbering direction.

New racks default to 48 RU. Existing rack records keep their stored height.

Rack placement validation checks device rack positions against rack height and detects rack unit overlap.

## Devices

Devices represent standalone equipment, frame cards and frames. Standalone equipment and frames may be placed directly in a location or rack; cards mount in compatible frames or remain unassigned.

Each device has:

- Stable ID.
- Name.
- Category ID.
- Required location ID.
- Optional rack ID.
- Optional rack start unit.
- Optional rack unit height.
- Status.
- Optional notes.

Device creation can generate I/O interfaces, ports, planned cables, and ledger allocations in one workflow.

Add/Edit Device uses General and I/O tabs. General exposes Device Name, Device sub-name, Manufacturer, Device model, Category, Location, Folder and equipment capability. Standalone equipment may have Mount height (RU); Frame Card equipment selects its frame family and slot span. Add Frame includes family, slot count and mount height. Label Prefix, Role, and Notes are not shown in Add/Edit Device.

All I/O interfaces are collapsed by default in Add Device, Clone and Edit, and Edit Device, including interfaces loaded from Device Collection or appended during the current session.

Add Device also includes a Device Collection tab. The bundled collection follows Manufacturer, Category, and Model folders. Selecting a model displays its hardware and ordered I/O summary plus complete compatibility results for the current project. Loading a compatible template replaces the Add Device draft, selects the first project location with no folder, proposes fresh project cable ranges, and returns to General for review. Loading never creates a device directly.

Standard devices can be exported as device-template JSON from the navigator. Export resolves project IDs to semantic names, stores effective interface colors, excludes placement and cable allocation data, and reports the intended `collections/devices` path. Bundled collection additions require an application restart or rebuild.

Standard devices also provide a `Clone and Edit` navigator action. It opens Add Device with the source hardware and ordered I/O definition prefilled, retains the source Location and Folder as editable defaults, clears rack/frame placement and runtime identity, preserves card capability/family/span and connector topology, and proposes fresh category-derived cable ranges. The draft still passes through the normal Add Device validation and does not create anything until the operator submits it.

In Planning and Upgrade, edit existing interface quantity, connector, directions, labels and allocation settings. Surviving channels keep their identity and compatible View anchors. Review removed channels, lost references, cable changes and broken connections before applying destructive edits. Production permits appending new interfaces while protecting existing interfaces and labels.

Rack-mounted standard devices can be unassigned from their rack without deleting the device. This clears rack assignment and RU placement, preserves mount height, and keeps the device in the rack's location. Terminal blocks are not unassigned through this workflow.

Terminal blocks are modeled as a device kind with fixed 1RU rack placement and matching rear/front port faces and single-channel connector types only. TB creation does not create planned cables or reserve cable numbers. A TB front-to-front patch receives a category-default cable number when the connection is made.

Creating or clearing a crosspoint is a normal project edit and must keep the current device or terminal-block workspace selected. Only explicit project lifecycle replacement—New Project, Import Project, or Load Sample—returns navigation to the project summary and clears stale transient editor state.

## Port Groups

Port groups are presented to users as I/O interfaces. A port group generates individual `Port` records using a count and naming pattern.

Each port group has:

- Stable ID.
- Device ID.
- Name.
- Direction.
- Category ID.
- Connector type ID assigned to the port group category.
- Count.
- Naming pattern.
- Cable prefix.
- First and last cable numbers.
- Numbering range ID.
- Planned cable creation flag.
- Locked state.

The form distinguishes physical connector quantity from total generated channels. Settings defines Single-channel (one channel) and Multi-channel (at least two) connector modes. Referenced mode/capacity is locked. Users may add D15, D47 or other names with the generic icon and a configured capacity. One eight-channel DB25 produces eight channel rows and, with planned numbering enabled, eight numbered cables; two produce sixteen.

Channels share the interface category and may have distinct input/output/bidirectional directions. The interface summarizes a common direction or Mixed. Child channels identify their parent physical connector and channel ordinal; they do not represent additional fitted connector types. Wiring one channel leaves sibling channels available.

Device and View diagrams show shared connector/fanout groups on each occupied side and separate numbered channel rows. Mixed connectors may span both sides using the same physical identity. Existing crosspoint pickers select target channels. Cable-table connector cells identify the shell and channel, such as `DB25 #1 / Ch 3`. No separate numbered trunk cable is created.

New I/O interfaces default to `{I/O NAME}-{000}` Cable Label Patterns. A blank Device Port Label Pattern mirrors that cable-facing label; a separate pattern changes only the device-body presentation. `{0}` is unpadded, while `{00}` and `{000}` remain padded. Editing one device row freezes all current labels in that interface for independent manual editing; Reset to Pattern clears every override. Device label operations never alter `Port.label`, cable endpoints, cable tables, connectivity, or numbering.

New interfaces derive their cable prefix from the selected category's `defaultCablePrefix`. The existing prefix is preserved unless an allowed edit changes it.

## Frames And Cards

Settings > Frames stores editable project family names, initially openGear, LYNX, Evertz, Generic and Calrec modular I/O. Family IDs match exactly; Generic is not a wildcard. Referenced families cannot be deleted. A locked vendor collection is deferred.

Add Frame provides Frame name/sub-name, Manufacturer, Model, Category, family, slot count, Location, Folder, optional mount height and the normal I/O tab for onboard network/reference/GPIO interfaces. The Frame workspace defaults to a numbered slot diagram showing assigned card names or Empty. Slot tiles have no connector drawings. Occupied slots offer Open Device and Unassign Card; empty slots offer compatible cards and validated assignment. The I/O tab shows the frame's own engineering diagram.

Cards remain individually selectable devices with ordinary I/O workspaces, inspectors and View placements. Frame Card capability requires a family and positive consecutive slot span. Assignment validates family, frame identity, bounds and occupancy; existing cards can move atomically. Installed cards derive location/folder and effective rack context from their frame and consume no independent RU. Unassignment retains identity, wiring and current location/folder.

Moving a frame or rack propagates card location/folder. Installed cards cannot be moved independently to another rack/folder/location. Occupied frames cannot be deleted; family/capacity edits must leave installed cards valid. Replacing a card never transfers wiring between identities. Frame cloning/template export, rear modules and backplanes remain deferred.

## Physical Cable Types

Settings > Cables has vertical category tabs. Users add named physical specifications such as Percon VK7 or Canare L 2.5 within a category. Every category has a protected General default for an unspecified cable specification; manufacturer need not be known. Names are unique within a category. Entries may be renamed; referenced entries cannot be deleted and category membership cannot change.

The Cables workspace is the only assignment UI. Its Cable type column supports category-filtered editing for planned/connected records and normal column filtering; retired records retain read-only history. New allocations use General. Cable category and known endpoint categories must match, and connector types must be assigned to that category. Existing connector groups permit configured simple cross-connector connections such as BNC to Micro BNC. Cable types do not create connector compatibility or join categories.

Type and category follow the numbered record. Normally the lower planned number supplies the connection. A fresh replacement reservation takes priority. Standby and retired records retain their own choices and are read-only. Type editing leaves numbering, ledger allocations, endpoints and Views unchanged. Length, electrical performance, manufacturer and part-number fields and installation management remain future extensions.

## Project Views

The standard-device presentation/anchor rules below also include frame cards and frame-owned I/O. Frames use their ordinary I/O diagram in Views; names-only slots belong to the Frame workspace.

A View is a named A4 or A3 portrait/landscape presentation canvas stored as a sibling collection on the project root. A new View defaults to A3 portrait, uses millimetre coordinates, and contains:

- Live placements referencing an existing standard device, terminal block, or rack by ID.
- Neutral, labeled, orthogonal manual lines between standard-device port or I/O Range anchors.
- View-only text headings and visual group rectangles.

Views do not copy source devices or racks. They never create, remove, renumber, connect, or disconnect ports or physical cables, and they do not change location hierarchy or rack assignment. Source changes remain live through ID references. Deleting a source removes only its direct View placements and attached View lines; unrelated placements and annotations remain.

View names are trimmed and case-insensitively unique among Views only. Dangling imported source references remain structurally loadable and are relational validation errors. Out-of-page content remains stored and is reported as a warning. Views use the normal project export and local autosave; no separate View file or storage service exists.

The left navigator starts the independently scrolling project tree directly below its label. A fixed Views shelf remains above the version footer, shows exactly three 42 px rows, and scrolls only its list when more Views exist. Add View defaults to the next available `View N` name and A3 portrait, selects the created View, and opens its page workspace. Its modal uses the same bottom-pinned StudioWire footer and actions as other creation forms. The View Inspector buffers name/Notes and format edits; populated page-format changes require confirmation and retain all coordinates. Deleting a View reports placement, line, and annotation counts and does not delete source devices or racks.

Version `0.2.9.02` adds existing objects by dropping the existing navigator payload onto the paper. Exact duplicate sources focus their current placement instead of creating another record. Pointer movement uses a local preview and commits once at interaction end; Delete removes only the placement plus attached View lines. The `0.2.9.02-fix-4` editor snaps direct drop, pointer movement, coordinate editing, and keyboard movement to an invisible View alignment grid whose horizontal and vertical pitch both equal one scaled standard-device I/O row. The grid begins at the 10 mm page margin, and Alt bypasses pointer snapping. The existing subtle 2.5 mm paper pattern remains the only visible canvas grid.

The `0.2.9.02-fix-2` maintenance UI renders standard-device blocks by uniformly reducing the complete Device Workspace diagram: a centered device body, ordered left/right I/O, connector/color anchors, cable routes and numbers, terminal-block chain markers, remote destination labels, and passive endpoint stubs. Connector internals and row geometry therefore retain exactly the same relative alignment instead of receiving separate compact overrides. The renderer is shared, read-only in a View, and never exposes crosspoint controls.

The `0.2.9.02-fix-3` Device Size control is View-wide and offers 70%, 80%, 90%, and 100%. It applies one uniform scale to every device and terminal-block placement and remaps all placements to the corresponding virtual-grid column and row so alignment survives the density change. Racks move with their grid slot but retain scale `1`. New devices inherit the current uniform View device size. Imported mixed or non-preset scales remain structurally loadable; the control reports a mixed state until the operator chooses a preset. This operation changes only View placement coordinates/scales plus normal stamps and change-log metadata.

The `0.2.9.02-fix-4` workspace keeps its header intentionally shallow: View name, Device Size, and viewport controls only. Page size, orientation, and Notes remain editable in the View Inspector. A selected placement exposes its View-only Display Label and coordinates plus a direct Open Device/Open Rack action; source metadata is not repeated in an accordion. Selection emphasis remains opaque while hovering.

Version `0.2.9.03` added the compact drawing strip and initial boundary-anchored lines. Version `0.2.9.05` replaces those legacy endpoints with the existing white row-end squares on standard devices and matching I/O Range midpoint squares. TBs, racks, missing sources, empty rows, and generic boundaries do not expose line anchors. Port/range IDs resolve live drawing geometry only and never assert engineering connectivity.

Lines retain deterministic orthogonal automatic routes and absolute manual waypoints. A canonical resolver keeps every rendered leg orthogonal even after endpoint movement, scaling, row changes, or malformed imported geometry. Dragging a straight-segment midpoint moves that segment in parallel; Shift-dragging an eligible midpoint creates a grouped four-corner Flex path, while corner handles reshape bends/Flex geometry without permitting diagonal legs. Delete removes one ungrouped bend or the complete selected Flex, and Reset Route restores automatic routing. A selected endpoint is reconnected by dragging its existing device/I/O Range square to another valid standard-device placement; invalid targets and cancellation leave the line unchanged. The Inspector provides fixed colors, widths, and horizontal or bottom-to-top vertical labels. Label dragging projects onto the route and stores normalized Manhattan arc length. All of these operations are single View-only transactions.

Mouse selection uses a quiet handles-only presentation: no line halo and no enclosing selection border or shadow on placements, Text, Areas, or I/O Ranges. Authored borders remain unchanged; keyboard focus, missing-reference warnings, out-of-page warnings, endpoint squares, bend handles, segment midpoint controls, placement grips, and resize handles remain available.

Version `0.2.9.04` adds transient collective selection for placements, Text, and Areas. Plain click selects one, Ctrl/Cmd toggles, a plain full-containment marquee replaces, and Shift-marquee adds. Collective drag, grid nudge, and removal commit once for the whole selection and preserve relative positions through one shared delta. This behavior is temporary canvas state, not logical grouping, and never enters JSON or autosave.

Version `0.2.9.06` adds one transient 50-entry undo/redo history per active View canvas. Placement, line, Text, Area, I/O Range, bend, route, label, style, and collective canvas mutations are transactional history entries; drag and resize pointer movement commits only once on release. View CRUD, View metadata/page settings, imports, project replacement, and underlying engineering-source changes are excluded. Redo is cleared by a new canvas edit, history resets when the active View or project is replaced, and source-only changes update live rendering without consuming history.

The View page is a keyboard-focusable editor with concise instructions, visible focus/selection states, keyboard tool creation, arrow/Shift-arrow movement, Delete/Backspace removal, Escape cancellation precedence, and standard undo/redo shortcuts. Pointer cancellation, lost capture, stale View changes, deleted sources/endpoints, and import replacement terminate transient gestures safely. Populated page-format changes predict target-page overflow using the same live placement, I/O Range, route, line-label, Text, and Area geometry as validation, report counts by element type, and preserve coordinates after confirmation.

I/O Ranges are View-only braces attached to standard-device left or right presentation rows. Two row clicks define a normalized inclusive range; a one-row range and unmarked gaps are valid, while same-side ranges cannot share a row. A range moves and uniformly scales with its device. Stable port IDs keep visual anchors through row changes but imply no direction, connectivity, cable count, or ownership.

Terminal blocks reuse the same rear/front connector, cable-number, and destination diagram in their source workspace and read-only View placement. Rack blocks use the current numbering direction, mounted source names, and existing placement diagnostics without repeating RU range/size inside each device block. These blocks expose no patch, rack-assignment, source drag, or other engineering-data editing controls. Missing imported sources remain selectable and removable placeholders. Placement growth or movement outside the paper is highlighted and reported without scaling or rewriting coordinates.

## Cable Numbering

Cable numbering is planned through project data, not inferred from drawings.

The numbering model includes:

- Cable prefixes such as video, audio, network, or control.
- Numbering ranges per prefix.
- A numbering ledger for allocated, skipped, and reserved numbers.
- Cable records that reference a unique cable number.

Cable numbers must be unique per project. New allocations use a three-digit minimum (`A-001`, `A-999`, `A-1000`); values grow naturally beyond three digits. Current-format stored numbers with four or more digits remain exact. Skipped gaps are reserved and cannot be reused, and ledger indices—not visual padding—control allocation safety.

StudioWire IO v0.2 tracks planned cable numbers, direct device links, device/TB links, TB front-to-front patching, cable register/filtering, standard-device deletion, JSON import/export, resilient local persistence, and validation. Interactive rack, device, and TB views are generated in-app views over project data; they are distinct from future exported drawing documents and prewire packages.

## Explicit Exclusions

The app excludes pin-level wiring, automatic pinout/electrical verification, numbered harness trunks, rear modules/backplanes, multi-channel TBs, frame cloning/template export, View print/export, prewire, Excel, Bartender, Visio, SVG/PDF document output, authentication and backend/database storage.

Browser autosave is local-only and uses `studiowire.io.project.current`. Only current project `0.2.11.00` and template `0.4.0` formats are accepted; older formats are rejected and legacy keys are not read. Unsupported/corrupt active contents remain untouched. Access/read failures also pause writes. Recovery offers an exact original-content download when readable and requires explicit acknowledgement before replacing the stored record with the working project. New Project, Load Sample and Import preserve this guard. In-memory JSON export remains available after autosave failure.
