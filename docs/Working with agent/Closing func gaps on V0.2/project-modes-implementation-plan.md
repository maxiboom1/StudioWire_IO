# StudioWire IO v0.2.11.00 — Planning, Production and Upgrade

Approved implementation plan, 13 December 2026. See the [product specification](../../specifications/PRODUCT_SPEC.md), [data model](../../specifications/DATA_MODEL.md) and [validation rules](../../specifications/VALIDATION_RULES.md) for the maintained contracts.

## Lifecycle

Start every new installation in Planning. Freeze the reviewed allocations in Production. Start an Upgrade from the current Production state and complete or discard it. Permit further Upgrade cycles. Allow an acknowledged reset from Production to Planning for correction and testing. Keep project approval status independent.

| Operation                                                             | Planning            | Production         | Upgrade            |
| --------------------------------------------------------------------- | ------------------- | ------------------ | ------------------ |
| Add equipment or interfaces                                           | Automatic numbering | Fresh numbers only | Fresh numbers only |
| Edit or remove existing hardware, labels, cable specifications or I/O | Yes                 | Protected          | Yes                |
| Initial placement and specification of additions                      | Yes                 | Yes                | Yes                |
| Change installed placements or occupied connections                   | Yes                 | Protected          | Yes                |
| Wire unused ports                                                     | Yes                 | Yes                | Yes                |
| Views and project information                                         | Yes                 | Yes                | Yes                |
| Automatic global renumbering                                          | Yes                 | No                 | No                 |
| Track hardware and wiring differences                                 | No                  | No                 | Yes                |

## Engineering changes

1. Add persistent project mode, nullable sparse Upgrade baseline and latest dated report. Support explicit transitions, validation, backup, acknowledgement, dirty form guards, protected autosave, JSON, restoration and stale command rejection. Add visible mode controls in the responsive header.
2. Give cables stable identity independent of display numbers. Represent ordered allocation runs and distinguish planned, connected, standby and permanently retired records. Validate numeric uniqueness, ownership, coverage and explicit reserved gaps in every mode.
3. Recalculate affected Planning prefixes in saved device, I/O, connector and channel order. Preview automatic changes. Preserve surviving ports, manual labels, compatible connections, cable metadata and View anchors. Confirm destructive edits. Cover standalone equipment, cards, frames, terminal blocks, clones and template creation.
4. Protect installed equipment through shared command and UI rules, including rack placement, frame operations, catalog changes, cable types and occupied crosspoints. Production allows appending interfaces. Upgrade additionally allows growth of an existing interface with separate allocation runs. Retire broken physical connections and their inactive reservations. Immediately give surviving AUTO channels fresh numbers, with priority on reconnection. Keep history for permanently retired numbers, even when a temporary Upgrade device is removed.
5. On a direct Upgrade reroute, show both affected links. Permit keeping either compatible physical cable with its number, type and notes or issuing a new cable. Identify retirements, freed ports and cancellation before one atomic commit. A retained cable can become connection-owned. Explicit disconnection and deletion permanently retire affected numbers. Replacement equipment has a new identity even if it has the old name.
6. Compare current hardware and wiring with immutable Production data. Store original records on first change, new IDs, order and rollback metadata. Report net equipment, I/O, label, channel, cable, type and connection differences. Exclude placement, project metadata, settings and drawing changes from the report while restoring them on discard. Provide summary, before/after values, device, type, prefix and number filters, source navigation and original details for removed records.
7. On completion validate, offer backup, confirm and preserve only the latest completed report. On discard warn against rollback after physical work, restore the entire previous project and reset transient state. On confirmed Planning reset offer backup, release retired numbers, clear report history, retain explicit gaps and automatically renumber live allocations.

## Acceptance and delivery

For MTX 20×20, multiviewer 16×2 and ATEM 40×24, begin with video allocations 1–40, 41–58 and 59–122. Expanding MTX to 40×40 in Planning must yield 1–80, 81–98 and 99–162 with existing compatible wiring preserved. Production appends at 123–142 and 143–162 in this three-device project. Upgrade may grow the original interfaces with the same new ranges. All additional equipment in a larger project counts toward the next available number.

Verify switcher replacement, explicit rerouting, two busy ends, temporary additions, repeated cycles, completed reports, exact rollback and reset. Test valid and invalid schema/ledger data, reload, quota failure, scale and View isolation. Run focused domain, reducer and UI tests, development checks, version synchronization and Chromium workflows.

Publish one internal development version with synchronized application and project format 0.2.11.00 and independent template format 0.4.0. Refresh Load Sample. Maintain current-format-only development policy and preserve unsupported autosaves. Installation progress, technician work assignments, multi-report history, printing and document exports remain future work.
