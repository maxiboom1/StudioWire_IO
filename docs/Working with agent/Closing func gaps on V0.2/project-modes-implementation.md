# StudioWire IO 0.2.11.00 implementation report

13 December 2026 · [Approved plan](project-modes-implementation-plan.md) · [Sample walkthrough](acceptance-walkthrough.md) · [Acceptance criteria](../../specifications/V0_2_ACCEPTANCE.md)

## Review scenarios

| Action                                                | Observed result                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resize the sample MTX from 20×20 to 40×40             | The multiviewer starts at V-081 and the ATEM at V-099. MTX output 1 stays connected to the same input and changes from V-021 to V-041.                        |
| Append an interface in Production after that resize   | The new slot receives V-165. The extra two SDI source channels account for V-163 and V-164.                                                                   |
| Grow the installed output interface during Upgrade    | The existing V-041 through V-080 run remains in place. Two more outputs receive V-166 and V-167. Reload preserves both runs.                                  |
| Remove the original sample ATEM in a separate Upgrade | Its 64 channel allocations and V-021 retire. The surviving MTX output gets V-125 immediately. A new device with the same name appears as a separate addition. |
| Change two occupied links directly                    | The operator can inspect the affected links, cancel, retain one compatible physical cable, or request a fresh cable.                                          |
| Discard after saving and reopening                    | The complete original Production JSON is restored, including the previous report.                                                                             |
| Simulate an autosave quota failure                    | Production stays in browser storage. Exporting the live Upgrade and reimporting it recovers the edits and allows exact discard.                               |

## Boundaries

The application accepts only project schema `0.2.11.00` and device templates `0.4.0`. Unsupported autosaves stay protected. The Upgrade checksum detects accidental damage to the stored baseline. It does not authenticate edits made outside StudioWire.

Completion keeps only the most recent report. The comparison covers hardware and wiring. Placement, project administration, catalog and drawing changes are restored on discard but excluded from the comparison. Reset to Planning deliberately releases retired numbers and clears the report. Export a JSON backup before using it on a real project.

The app remains local to the browser. Large projects and broad Upgrades can exhaust browser storage. The scale check uses an in-memory storage adapter and does not establish a browser storage limit.

## Verification

- `npm run check` passed. All 565 tests in 120 files passed. Domain and state coverage reached 88.15% of lines and 85.89% of branches. Formatting, lint, TypeScript, build, fixtures, version checks and cleanup passed.
- All 18 Chromium scenarios passed with two workers. They include the MTX, rerouting, recovery, protected autosave and Upgrade workflows.
- The sample validator found no errors or warnings. All five bundled device templates validated.
- The scale check passed with 168 devices, 2,816 ports and 2,561 cables. Removing one connected device added 354,456 characters to the serialized project during Upgrade. Reimport, exact discard and completion passed on that project.
- The build still reports a large JavaScript chunk and outdated Browserslist data. No release archive was created or published.
