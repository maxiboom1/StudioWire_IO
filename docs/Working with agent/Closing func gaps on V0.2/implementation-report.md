# Engineering model implementation report

Delivered local application/project schema **0.2.10.3** and current-only device-template schema **0.4.0**. The approved stages are recorded in the root README changelog. Git, publishing and source packaging were not performed.

## Implemented

- Recovery prerequisite: current-only imports, unchanged rejected saved bytes, paused autosave across project lifecycle actions, original-data download and explicit replacement confirmation.
- Breakout connectors: configurable single/multi-channel capacity, physical connector quantity, mixed per-channel directions, independent numbered branches, shared fan-out rendering and stable drawing anchors. Creation, append, clone and templates preserve total channel counts. Ordinary connector compatibility remains; multi-channel children connect by category/direction.
- Cable types: per-category Settings catalogs, protected General defaults, inline cable-register assignment/filtering, category validation and retained selections across connected/planned/retired numbered records.
- Frames: configurable families, multi-slot cards, occupancy/fit checks, names-only slot workspace, onboard I/O, frame/card movement, deletion guards and independent card diagrams/templates. Card properties support direct moves and unassignment; dirty metadata protects placement actions.
- Prompt, clarification, reference-image and approved-plan archives; centralized workflow-artifact instructions; synchronized canonical specifications.

## Verification completed

| Check                                  | Observed result                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check:dev`                    | Passed; 490 tests at that checkpoint, five collection templates, production build, clean current sample and cleanup                                                          |
| Final `npm run check`                  | Passed; **498 tests in 109 files**, coverage thresholds, formatting, ESLint, TypeScript, build, current/rejected fixtures, version synchronization and recursive cleanliness |
| Browser suite                          | **11 Chromium tests passed**, including ordinary device/TB lifecycle, current-only imports, recovery and the combined engineering workflow                                   |
| Updated card-movement browser scenario | Passed again after extending it to move a wired card through its Inspector and verify occupancy after reload                                                                 |
| Agent visual review                    | Inspected Audio DB25 fan-out, mixed GPIO, names-only frame slots and shared drawing Views                                                                                    |
| Browser geometry                       | Checked mixed fan-out branches and terminal-block chains on both sides; fixed branch boundaries and unchanged outer anchors                                                  |

Verification found and corrected a same-millisecond changelog-ID collision, stale manual label arrays after connector quantity changes, terminal-block/fan-out layout overlap, cable-number/connector-label overlap and missing/ambiguous General catalog command failures. Invalid relational imports now produce controlled command errors for these missing defaults rather than throwing.

The production build retains non-blocking Browserslist-age and bundle-size advisories. No release-tooling expansion or dependency refresh was added for those advisories.

## Owner walkthrough

Follow [the acceptance walkthrough](acceptance-walkthrough.md). A representative importable project is available at the local path recorded there; its builder lives in `src/test/engineeringProject.ts` and is exercised by combined domain and browser tests.

Owner acceptance remains pending. Existing development project/template formats are deliberately unsupported and are not migrated; rejected saved contents remain recoverable. Pins, electrical suitability, rear modules/backplanes, numbered harness trunks, routing matrices, exports and backend services remain outside this implementation.
