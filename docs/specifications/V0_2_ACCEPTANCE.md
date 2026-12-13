# StudioWire IO v0.2 Acceptance

This document defines repeatable acceptance for the maintained local v0.2 release line, including the View presentation model and current `0.2.11.00` engineering-model additions. Project engineering data is the source of truth; View records are project-owned presentation data, while generated document packages remain future v0.3.0.0 scope.

## Scope Statement

v0.2 is complete around:

- Structured project/settings/location/rack/device/TB data, modular frames and independently wired cards.
- Configurable single/multi-channel connectors, physical quantities, mixed channel directions, generated channel rows and planned numbering.
- Direct device, device-to-terminal-block, and terminal-block front-to-front connection modeling.
- Cable register visibility, category-filtered physical type assignment, protected General defaults and column filtering.
- Relational validation and structural JSON import validation.
- Guarded location and rack deletion. Device removal releases numbers in Planning, is blocked in Production and retires affected numbers in Upgrade.
- Exact current-only JSON import/export, controlled older-version rejection and non-destructive rejected-autosave recovery.
- Resilient local browser persistence and recovery.
- Bundled, validated device templates that populate Add Device without bypassing project validation.
- Independent pattern/manual device-body I/O labels that never alter cable-facing `Port.label`, endpoints, allocations, or numbering ledgers; current-only template schema `0.4.0` preserves connector topology and semantic frame-card family/span.
- Persistent project-level View metadata, live source references, neutral manual lines, and View-only annotations that cannot modify connectivity, numbering, rack assignment, or location hierarchy.
- Flat View navigation and CRUD, buffered View metadata/page settings, validation-issue routing, and exact A3/A4 portrait/landscape page workspace behavior.
- Live View device/TB/rack placement by navigator drag-and-drop, transient modifier/marquee multi-selection, atomic collective move/delete, View-only presentation labels, direct source opening, source-safe removal, and read-only technical blocks. Standard-device blocks uniformly reduce the complete Device Workspace diagram, an invisible equal-pitch virtual grid aligns both axes to I/O-row resolution, and one View-wide 70/80/90/100% Device Size control updates all device/TB blocks.
- View-only neutral orthogonal lines anchored to standard-device ports/I/O Ranges, text headings, visual Area backgrounds stored as `kind: 'group'`, and standard-device I/O Range braces. Canonical routes, parallel segment movement, grouped Flex paths, line styles, and route-constrained labels remain presentation-only; their operations cannot change physical connectivity, cable numbering, rack assignment, location hierarchy, devices, ports, or endpoints.
- Transactional View-local canvas undo/redo with a 50-entry limit, keyboard shortcuts, form-focus exclusions, lifecycle reset, source-only live-update preservation, and no serialized history state.
- Accessible keyboard-first canvas operation, safe pointer cancellation/stale-gesture rejection, and populated page-format confirmation with exact target-page overflow counts and coordinate preservation.
- Validated frame family/slot assignment, multi-slot occupancy, identity-preserving moves/unassignment, frame-owned I/O and a names-only slot workspace.

Current `0.2.11.00` preserves View orthogonal routing, snapping/Flex editing, endpoint reconnection, source-safe geometry, three-digit cable numbering and View-only history. The model stops at connector channels; pins, electrical verification, numbered harness trunks, rear modules/backplanes, multi-channel TBs, frame templates/cloning, printing/export, backend storage and collaboration remain outside this phase.

This document is an acceptance contract and coverage map, not a fresh test-run report. See the implementation/test report under `docs/Working with agent/Closing func gaps on V0.2` for observed results and remaining manual checks.

## Project mode acceptance

1. In a new Planning project, add a video MTX 20×20, multiviewer 16×2 and ATEM 40×24. Wire MTX output 1 to ATEM input 1. Resize the MTX to 40×40. Expect video ranges 1–80, 81–98 and 99–162, stable channel identities and the same connection on V-041. Explicit gaps stay reserved.
2. Starting again at the three original devices, enter Production. Existing I/O, labels, cables, occupied crosspoints and placements are protected. Appending 20 inputs and 20 outputs uses 123–142 and 143–162. Upgrade growth of the original interfaces uses separate runs. Load Sample includes an extra SDI source on 123–124, so fresh numbers there begin at 125.
3. Start Upgrade and remove the sample ATEM. Verify retirement of 59–122 and 21, new V-125 on MTX output 1, and a new identity for a replacement of the same name. Test a direct reroute across two occupied links with each cable choice, a fresh number and cancellation.
4. Reload the Upgrade and inspect net changes. Discard must restore the complete original, including Views and any preceding report. Complete another cycle and verify only the latest report remains. Confirm reset to Planning, released retirements and preserved explicit gaps.
5. Check unsupported and damaged Upgrade imports, a simulated autosave quota failure and an exported Upgrade restored from JSON.

Automated coverage includes `tests/e2e/mtx-io.spec.ts`, `tests/e2e/upgrade-wiring.spec.ts`, `tests/e2e/project-modes.spec.ts` and `src/state/projectNumberingModes.test.ts`.

## Validation Reference

Task-specific command selection, gate hierarchy and cleanup instructions are maintained in [the central validation rules](../agent-rules/studiowire/validation-gates.md). The acceptance matrix below records the existing verification coverage; exact script definitions remain in `package.json`.

## Acceptance Matrix

| Acceptance item                                                            | Verification                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clean install and deterministic build                                      | `npm ci`, `npm run build`, and package-extraction verification for release checkpoints                                                                                                                                                           |
| Version synchronization                                                    | `npm run version:check` checks package, lockfile, TypeScript constant, JSON Schema, sample data, README, data model, and visible UI version usage                                                                                                |
| Multi-channel expansion, direction, numbering and compatibility            | Connector topology/compatibility tests, creation/edit/clone/template tests and channel direction component tests                                                                                                                                 |
| Frame/card family, slot bounds/overlap, move/unassign and own I/O          | `src/domain/frameOperations.test.ts`, frame handler tests, `src/components/frames/FrameWorkspace.test.tsx` and shared device/View tests                                                                                                          |
| Cable type catalog, General defaults, lifecycle metadata and assignment    | `src/domain/cableTypes.test.ts`, cable row/filter tests and settings/table component behavior                                                                                                                                                    |
| Current structural schema validation                                       | `npm run validate:fixtures`, `src/domain/projectContract.test.ts`, and JSON Schema validation inside the import pipeline                                                                                                                         |
| Relational validation behavior                                             | `src/domain/validators.test.ts`, `src/domain/validation/validationModules.test.ts`, and `src/domain/projectBehaviorCharacterization.test.ts`                                                                                                     |
| View model isolation, geometry, validation, and canvas operations          | `src/domain/viewOperations.test.ts`, `src/domain/validation/views.test.ts`, and `src/state/projectHandlers/viewHandlers.test.ts`; engineering collections remain byte-equivalent across View mutations                                           |
| Current-only JSON round trip and unsupported versions                      | `src/domain/projectImport.test.ts`, `src/domain/projectContract.test.ts`, `npm run validate:fixtures` and current-only import E2E scenarios                                                                                                      |
| Rejected storage preservation, exact raw download and explicit replacement | `src/state/projectStorage.test.ts`, `src/state/projectRecovery.test.ts`, `src/state/ProjectContext.recovery.test.tsx`, `src/state/projectExport.test.ts`, recovery dialog tests and E2E recovery scenario                                        |
| New, open, load sample, import, export flows                               | Playwright lifecycle and import/export tests in `tests/e2e/studiowire.spec.ts`; export/import compares complete project-domain JSON with only volatile download path excluded                                                                    |
| Local save, reload, unavailable storage, rejected-record preservation      | Playwright storage tests plus `src/state/projectStorage.test.ts` and `src/state/projectAutosave.test.ts`; quota/write failure after a user edit is covered by unit tests, not browser injection                                                  |
| Settings and connector compatibility                                       | Playwright settings test plus `src/domain/connectorCompatibility.test.ts`                                                                                                                                                                        |
| Location, rack, device, and terminal-block creation                        | Playwright lifecycle tests plus reducer and domain command tests; editing proof is limited to settings edits, rack movement, device deletion, and reducer-level update behavior                                                                  |
| Rack placement and movement                                                | `src/domain/rackPlacement.test.ts`, `src/domain/rackDiagnostics.test.ts`, `src/state/projectReducer.test.ts`, and focused rack canvas/controller tests under `src/components/racks`                                                              |
| Cable allocation, skipped reserved gaps, and uniqueness                    | `src/domain/cableNumbers.test.ts`, validator tests, and Playwright lifecycle export inspection                                                                                                                                                   |
| Direct device connections                                                  | Playwright lifecycle test and `src/domain/connections.test.ts`                                                                                                                                                                                   |
| Device/TB connections                                                      | Playwright lifecycle test and `src/domain/connections.test.ts`                                                                                                                                                                                   |
| TB front-to-front connections                                              | Playwright lifecycle test and `src/domain/connections.test.ts`                                                                                                                                                                                   |
| Disconnect behavior                                                        | Playwright lifecycle test and `src/domain/connections.test.ts`                                                                                                                                                                                   |
| Device deletion and cable-number release                                   | Reducer/domain tests plus Playwright lifecycle coverage for removed reconnection candidates                                                                                                                                                      |
| Cable register and filtering                                               | `src/components/cables/cableRows.test.ts`, `src/components/layout/CablesWorkspace.test.ts`, and Playwright exported cable assertions                                                                                                             |
| Navigator grouping and interaction boundaries                              | Pure tree model/collapse tests and rendered navigator tests under `src/components/layout`, plus Playwright lifecycle navigation coverage                                                                                                         |
| View CRUD, selection, page formats, and viewport controls                  | `src/components/layout/StudioWireShell.test.tsx`, `src/components/common/selection.test.ts`, and focused tests under `src/components/views`                                                                                                      |
| View live placement, technical rendering, and source isolation             | `src/domain/viewPlacement.test.ts`, `src/components/devices/devicePresentationModel.test.ts`, focused `src/components/views` tests, and View reducer isolation tests                                                                             |
| View history, keyboard, lifecycle, and format prediction                   | `src/domain/viewCanvasHistory.test.ts`, `src/domain/viewFormatPrediction.test.ts`, `src/components/views/ViewCanvasHistoryContext.test.tsx`, `src/components/views/ViewWorkspace.test.tsx`, and `src/components/layout/StudioWireShell.test.tsx` |
| Illustrative current sample View and exact round-trip                      | `src/domain/projectContract.test.ts`, `npm run validate:project -- docs/samples/sample-project.studiowire.json`, and the normal `check:dev` sample gate                                                                                          |
| Unsupported export/auth/backend features absent                            | README, `docs/specifications/PRODUCT_SPEC.md`, `docs/planning/ROADMAP.md`, this acceptance doc, and UI/E2E coverage with no unsupported controls expected                                                                                        |
| Synthetic multi-thousand-port persistence/import/export check              | `npm run check:scale`                                                                                                                                                                                                                            |
| Chromium browser availability                                              | `npm run test:e2e:install` installs the lockfile-compatible Chromium browser used by Playwright for release/E2E checkpoints                                                                                                                      |
| Clean source packaging                                                     | `npm run package:source`, ZIP-aware source-package extraction verification, `npm run clean`, and `npm run clean:check` for release checkpoints                                                                                                   |

## Manual Visual Check

Automated tests cover behavior and data equivalence. Before publishing, a human may optionally run `npm run dev`, load the sample project, and visually inspect:

- App shell layout with tree, workspace, inspector, and validation panel.
- Device and terminal-block connection views.
- Add Device, Add Frame and Add TB dialogs; confirm referenced connector capacity is locked and Multi-channel TBs are rejected.
- One DB25 with eight numbered channels and two connectors with sixteen, including mixed directions, partial connection and grouped fanout in Device/View diagrams.
- A frame with one- and multi-slot cards: names-only slots, compatible assignment, blocked overlap, frame-owned I/O, independent card diagrams and identity-preserving moves/unassignment.
- Cable type category tabs, General protection and category-filtered table editing; retain type on disconnect/retirement and prevent cross-category assignment.
- Unsupported/corrupt stored contents: original download, blocked autosave after New/Sample/Import, and explicitly confirmed replacement.
- The bottom-anchored Views section with no Locations, aligned Add control, bottom-pinned Add/Rename modal footer, Add/Rename/Delete flows, and the streamlined selected View Inspector.
- A4 and A3 pages in portrait and landscape at 100%, Fit Page, and Fit Width zoom.
- A View containing a standard device, terminal block, 48 RU rack, and high-port-count device at several zoom levels; verify aligned connector icons, readable live summaries, move-only selection affordances, and out-of-page highlighting.
- The `Signal Overview` sample View at Fit Page, Fit Width, 100%, and high-detail zoom; verify its Area remains behind two live devices, the blue `4x SDI` line resolves to row anchors, and its black label stays readable.
- Keyboard-only Select, Text, Area, Line-anchor traversal, nudge, remove, undo, and redo; verify focus remains visible and form typing never triggers canvas shortcuts.
- A populated page-format change that reports placement/Line/annotation overflow, offers Cancel and Keep layout, and preserves all coordinates when confirmed.

This visual check is not a substitute for the automated gates.
