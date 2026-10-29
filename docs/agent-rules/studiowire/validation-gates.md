# StudioWire Validation Gates

Keep [V0_2_ACCEPTANCE.md](../../specifications/V0_2_ACCEPTANCE.md) aligned with actual scripts, architecture, product documentation and release packaging. Do not expand release tooling simply because a feature task touches the project.

## Choose The Appropriate Checks

| Work                            | Existing verification                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| Documentation/rule organization | Targeted formatting, links/references, affected maintenance checks and cleanliness               |
| Feature development             | Focused tests, typecheck and build; `npm run check:dev` for a complete ordinary development pass |
| Stabilization/refactor          | `npm run check` and relevant broader checks                                                      |
| Release                         | `npm run check:release`, source packaging or `npm run check:full` as required by the task        |

Useful focused commands include `npm run typecheck`, `npm run test:run`, `npm run build`, `npm run validate:collections`, `npm run validate:project -- docs/samples/sample-project.studiowire.json`, `npm run validate:fixtures`, `npm run summary -- docs/samples/sample-project.studiowire.json` and `npm run version:check`. Validate collections after template additions or edits.

Release packaging, clean-extraction verification, Chromium installation and Playwright scenarios are not mandatory after every ordinary feature or visual change.

## Preserve The Nonrecursive Gate Hierarchy

- `check:dev`: typecheck, unit/contract tests, bundled collection validation, build, current sample validation, cleanup and cleanliness. No mandatory E2E, browser installation or source packaging.
- `check`: script hierarchy guard, formatting, lint, typecheck, build, coverage-backed tests, fixture validation, version synchronization, cleanup and cleanliness.
- `check:release`: `check`, synthetic scale validation, Chromium bootstrap and Playwright E2E.
- `package:source`: create and inspect the source ZIP, verify a clean extraction with installed dependencies and `check:release`, validate/print the sample, check version synchronization and remove the extraction. It must not call `check:full`.
- `check:full`: `check:release`, `package:source`, then final cleanup and cleanliness only.

The exact commands are maintained in `package.json`; keep this description and the acceptance matrix consistent with them.

## Cleanup

Run `npm run clean` and `npm run clean:check` before finishing work. Do not leave `dist`, `coverage`, `.vite`, `.playwright-cli`, `test-results`, `playwright-report`, `blob-report`, `output`, `.source-package`, `.tmp`, `.temp`, `*.tgz`, `*.zip`, `*.tsbuildinfo`, logs, debug files or screenshots generated for checks.

Cleanup/checks recurse under the maintained tree, skip `.git` and `node_modules`, avoid external symlinks and report sorted relative paths. Do not change acceptance or weaken checks to conceal a failure.
