# StudioWire IO — Breakout connectors, cable types and modular frames

## 1. Delivery approach and boundaries

Implement this as **three feature iterations**, preceded by a small persistence prerequisite. Each iteration includes its usable UI, data contracts and tests. Finish with a combined engineering walkthrough with you.

| Stage | Proposed version                              | Result                                                                             |
| ----- | --------------------------------------------- | ---------------------------------------------------------------------------------- |
| 0     | `0.2.10.0`                                    | Safe handling of rejected autosaves and the pending current-format-only transition |
| 1     | `0.2.10.1`                                    | Multi-channel connectors, mixed directions and numbered fan-out                    |
| 2     | `0.2.10.2`                                    | Category-based physical cable types                                                |
| 3     | `0.2.10.3`                                    | Frames, compatible cards and slot placement                                        |
| 4     | No additional version unless fixes are needed | Integrated verification and your acceptance walkthrough                            |

Version targets become approved through this plan. Each implementation release keeps application/schema versions, samples, documentation and version checks synchronized.

**Confirmed decisions**

- Use **Single-channel** and **Multi-channel** as connector modes. “Breakout” describes their fan-out presentation.
- Catalog connectors define channel capacity without AES, GPIO or other signal semantics.
- Device I/O determines category and individual channel directions.
- Multi-channel connections require matching category and valid directions.
- Show grouped fan-out with independently numbered channel lines.
- Cards may occupy several consecutive slots, and wiring follows the card when moved.
- Cable-type selections stay attached to their cable numbers.
- Drawing Views represent frame-owned I/O using the existing device-style diagram.

Pins, pinouts, electrical verification, separate harness/trunk numbering, routing matrices, rear modules, backplane connections, nested frames, exports and backend work remain outside this implementation.

This is a planning-only response. No repository files have been changed or tests run.

## 2. Existing-code findings and architectural choices

| Finding                                                                                         | Required response                                                                                  |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Device creation, Edit append, range previews and templates assume one generated port per count. | Share one topology-expansion calculation across these workflows.                                   |
| Drawing layout currently filters interfaces by direction before collecting ports.               | Lay out individual channels by their actual directions so mixed connectors do not lose channels.   |
| View anchors and I/O Ranges depend on individual port rows.                                     | Preserve those rows and IDs; add connector grouping around them.                                   |
| Rack diagnostics treat rack-mounted devices as independent RU occupants.                        | Only frames consume rack space; installed cards derive their physical placement through the frame. |
| Connecting two planned cables keeps the lower-number record and retires the other.              | Preserve each record’s cable-type selection through this lifecycle.                                |
| Retired cables can have both endpoints cleared.                                                 | Store cable category explicitly rather than always deriving it from endpoints.                     |
| Rejected autosaves are currently removed during recovery.                                       | Preserve rejected data and prevent subsequent autosave from overwriting it.                        |

Catalogs remain **project Settings**, included in project JSON. This follows the existing local application architecture.

Domain calculations and validation stay outside React components. Focused handlers coordinate mutations; shared renderers supply Device workspaces and drawing Views.

## 3. Implementation stages and acceptance criteria

### Stage 0 — Persistence prerequisite and workflow records

**Persistence**

Complete the already documented current-format-only development policy:

- Accept only the current project and device-template formats; remove runtime migration branches and tests that promise legacy compatibility.
- Reject unsupported files with a clear version error while preserving the open project.
- Keep rejected or corrupt autosave contents unchanged at their storage keys.
- Block autosave from overwriting an unresolved active saved record. Show its error and provide a raw-data download plus an explicit replacement action.
- New Project, Load Sample and Import must respect this recovery block. Cancel pending autosave work when recovery or lifecycle state changes.
- If storage cannot be read reliably, do not assume it is safe to overwrite.

This is a bounded recovery safeguard, without introducing a general backup-management system or development-version migrations.

**Workflow records**

After approval and when file writes are permitted:

- Add a centralized workflow-artifacts rule under `docs/agent-rules/`, linked from its reading index. Keep root `AGENTS.md` as the discovery entry point.
- Save each owner prompt verbatim under `docs/Working with agent/alex prompts`, using timestamped, sequenced filenames.
- Backfill the substantive prompts and clarification answers available in this chat. Preserve attachment references and copies of the supplied reference images.
- Place all plan documents under `docs/Working with agent/Closing func gaps on V0.2`.
- Keep canonical product, data-model and validation specifications in their established locations; plans link to them.
- Prompt and planning-document maintenance itself does not create an application release.

**Acceptance**

- Unsupported and corrupt autosaves survive startup byte-for-byte.
- Automatic saving cannot overwrite unresolved saved data.
- Recovery remains usable when storage writes fail.
- Failed file imports preserve the active project.
- Current-format round trips work; unsupported formats are rejected.
- Prompt archives reproduce the supplied text, and the new rule is discoverable through the central index.

### Stage 1 — Multi-channel connectors and breakout presentation

**Data model**

Extend the existing entities rather than introducing pins or a full cable-assembly subsystem.

| Entity                  | Change                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| Connector catalog entry | Mode and fixed channels-per-connector                                                                   |
| I/O interface           | Physical connector quantity; existing count remains total generated channels                            |
| Port                    | Physical connector ordinal and channel ordinal; existing direction remains the actual channel direction |
| Interface direction     | Common direction when uniform, otherwise `mixed`                                                        |
| Cable endpoint          | Continues referencing an individual Port                                                                |

Examples:

- One eight-channel DB25 produces **8 ports and 8 planned cables**.
- Two produce **16 ports and 16 planned cables**.
- Disabling planned cables produces channels without cable records or ledger allocations.

The catalog definition has no category or direction semantics embedded in its capacity. Existing category assignments allow the same definition to be used for Audio and Control.

Provide DB25 with eight channels as the starting default. Other names and capacities—including DB9, DB15 and D47—are user-configurable. Capacity is never inferred from the connector’s name. Different capacities use distinct catalog entries.

Do not introduce an artificial “Open” child connector. A channel inherits its parent’s physical descriptor, displayed with context such as **DB25 #1 / Ch 3**.

**Creation, editing and connections**

- Label the form quantity **Connectors**, alongside a calculated **Total channels** and planned-cable total.
- Offer a common direction plus an expandable per-channel direction editor. Direction choices are Input, Output and Bidirectional.
- Number channels in stable connector-major/channel-major order, independently of drawing side.
- Use the same expansion helper for creation, Edit append, clone, template loading and numbering previews.
- Preserve today’s locked topology policy for existing interfaces. Names and labels remain editable; new interfaces can be appended.
- Block changes to catalog mode/capacity while referenced. Name/icon edits remain allowed.
- Keep ordinary connector compatibility unchanged.
- When either endpoint is a multi-channel child, check category, category assignment and actual channel directions. Connecting one channel never connects siblings.
- Multi-channel profiles are unavailable for terminal blocks in this iteration.

**Presentation and templates**

- Preserve one row and connection control per channel.
- Draw a shared parent connector and fan-out spanning its channel rows. Every branch shows its cable number and channel identity.
- Inputs appear left; outputs/bidirectional channels appear right. Mixed connectors use the same labeled connector identity on both sides, with a shared-connector cue.
- The trunk graphic is presentation only and has no connectable endpoint.
- Reuse this rendering in drawing Views, preserving individual port anchors and I/O Range behavior.
- Extend templates with connector quantity, expected capacity and channel directions. Reject same-named connector definitions with incompatible capacity.
- Preserve label-array lengths against total channels. Explicitly convert the bundled eight-row DB25 interface to **one connector × eight channels**, preserving eight generated rows rather than expanding to 64.

**Acceptance**

- One and two eight-channel connectors generate exactly 8 and 16 channels, cables and correctly covered allocations.
- A mixed-direction D15 displays and connects each channel on the correct side.
- Custom connector names work without name-specific logic.
- Reconnecting one channel preserves sibling connections and allocations.
- Wrong-category and invalid-direction connections are blocked consistently in picker, command and validator.
- Clone, template loading and Edit append do not multiply counts twice.
- Fan-out labels, numbers and View anchors remain correct at all supported Device Sizes.
- Ordinary connectors, terminal blocks, reserved gaps and deletion behavior retain their existing contracts.

### Stage 2 — Physical cable types

**Catalog and assignment**

Add:

- Project cable-type catalog entries containing ID, category, name and a protected General marker.
- Required category and cable-type references on each Cable record.

Every category has exactly one protected **General** type. Creating a category creates its General entry atomically. General means the physical specification is unspecified.

Settings gains a **Cables** tab with vertical category tabs. Users can add, rename and delete named types, such as “Canare L 2.5” or “Percon VK7”.

- Names are unique within a category, ignoring case and surrounding whitespace.
- Referenced types cannot be deleted.
- Category membership is fixed; creating a replacement entry avoids silently recategorizing existing cables.
- General cannot be deleted or renamed.
- Manufacturer, length and other physical specifications are deferred; the type name provides the requested identification.

The Cables workspace gains an inline **Cable type** selector and matching column filter. This is the only cable-assignment UI. Retired records retain their selection as read-only history.

**Validation and lifecycle**

- New planned cables and TB patch cables default to their category’s General type.
- Cable type, cable category and resolved endpoint categories must agree.
- Both parent connector types must be assigned to that category.
- Connector compatibility groups continue permitting configured ordinary cross-connector links, such as BNC–Micro BNC. They do not join categories.
- A planned cable with one unknown endpoint can receive a specific type.
- Connect, disconnect and rewire preserve selections on their original numbered records. The winning lower-number cable retains its own selection; there is no automatic transfer.
- Editing a type changes no endpoints, numbers, allocations or View content.

**Acceptance**

- VK7 can be assigned to a configured compatible Video BNC–Micro BNC connection.
- An Audio cable type cannot be assigned to that Video cable.
- Default and newly added categories contain General.
- Selections survive planned, connected, disconnected and retired states.
- Different selections remain attached to their original numbers after connecting two planned cables.
- Renaming a type updates its displayed name without breaking references; deleting a used type fails.
- JSON persistence retains category/type information even when retired endpoints have been cleared.

### Stage 3 — Frames and modular equipment

**Data model and compatibility**

- Add `frame` as a device kind, sharing existing identity, metadata and I/O ownership.
- Ordinary devices gain an equipment type: **Standalone** or **Frame Card**.
- Settings gains a **Frames** tab for family definitions, initially openGear, LYNX, Evertz, Generic and Calrec modular I/O.
- Frames reference a family and positive slot capacity.
- Cards reference a family, positive slot span defaulting to one, and optional frame/start-slot assignment.
- Family compatibility uses exact IDs. **Generic is a family, not a wildcard.**
- Family names are editable; referenced families cannot be deleted. Immutable manufacturer collections remain future work.

**Placement and lifecycle**

- Only the frame consumes rack RU. Installed cards have frame placement and no independent rack/RU assignment.
- Cards remain independent devices with their own ports, cables and drawing placements.
- Installing a card reserves its complete consecutive slot span. Reject family mismatch, occupied slots and capacity overflow atomically.
- Assigned cards follow the frame’s location/folder. Individual hierarchy edits are disabled while assigned.
- Moving a card preserves its identity, ports and wiring. Unassigning preserves its last effective location/folder.
- Moving a frame updates its cards atomically. Unassigning the frame from a rack leaves cards installed.
- Block deleting an occupied frame, shrinking capacity over installed cards, or changing its family incompatibly.
- Card deletion releases its slots and uses existing cable/ledger/View cleanup.
- Replacement means unassigning the old card and assigning another. Connections are not silently transferred between device identities.
- Preserve the current restriction on moving populated racks across locations.

**UI, Views and templates**

- Add **Add Frame** from Location/Folder workflows.
- Frame General fields include name, sub-name, manufacturer, model, family, slots, location, folder and RU height/placement, alongside applicable existing metadata.
- Frame workspace has **Slots** and **I/O** tabs.
- Slots show numbers, Empty or card names; spanning cards cover their occupied slots. Selecting a card opens its normal Device workspace.
- Empty-slot assignment offers compatible unassigned cards. Card properties also expose frame/start-slot assignment.
- Frame I/O uses normal interface creation, including multi-channel connectors.
- Drawing Views show frame-owned I/O through the shared device diagram. Extend anchor validation to frames; the slot map remains in the Frame workspace.
- Card clone/templates retain family, span and I/O, clear installation, and allocate fresh identities/numbers. Templates resolve families by name.
- Frame cloning and frame collection export are deferred; unsupported actions are hidden.

**Acceptance**

- Matching cards install; wrong-family, overlapping and overflowing placements fail without partial changes.
- Multi-slot occupancy is consistent between form, slot diagram and validation.
- Frames consume RU once; cards create no rack collisions.
- Card and frame-owned I/O connect independently.
- Card moves/unassignment preserve wiring and View references.
- Frame movement propagates placement correctly to installed cards.
- Occupied-frame deletion and incompatible edits are blocked.
- Card clone/template round trips preserve capabilities without copying installation.

## 4. Verification and acceptance walkthrough

For each feature iteration, run focused domain/handler tests, important interaction tests, current JSON round trips, `check:dev`, version synchronization and targeted formatting/lint. Run the broader stabilization checks for Stage 0 and final integration. Clean generated verification outputs afterward.

The final walkthrough will cover:

1. An eight-channel Audio DB25 with independently connected, numbered branches.
2. A Control D15 with mixed input/output channels.
3. A compatible multi-slot card installed in a rack-mounted frame.
4. Frame-owned Ethernet/reference I/O.
5. Specific and General cable-type assignments.
6. Card moves, unassignment, disconnect and guarded deletion.
7. Save, reload, export and reimport with identities, wiring and selections preserved.
8. Ordinary-device and terminal-block regression workflows.

Release packaging and publication remain under owner control and are not prerequisites for each feature iteration.
