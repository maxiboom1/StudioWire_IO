# StudioWire Terminology And Naming

## User-Facing Language

| Data field or concept                      | UI wording      |
| ------------------------------------------ | --------------- |
| `Device.name`                              | Device Name     |
| `Device.code`                              | Device sub-name |
| `PortGroup.name`                           | I/O Name        |
| `subLocations` / `subLocationId`           | Folder          |
| Project presentation canvas                | View            |
| Visual rectangle stored as `kind: 'group'` | Area            |

Use `{I/O NAME}` as the canonical interface-name port-label token. `{NAME}` remains a data-level compatibility alias and must not be presented as the default UI token. Reserve internal storage names for code, schemas and data-model documentation.

## Code And Files

- React components and TypeScript types use PascalCase.
- Functions, variables, hooks and normal modules use camelCase.
- Reducer action constants use UPPER_SNAKE_CASE.
- Validation codes and CSS classes use kebab-case.
- Current documents use stable, non-versioned filenames under `docs/`.
- Detailed agent rules live under `docs/agent-rules/`. Root `AGENTS.md` is the discovery bootstrap only; do not duplicate detailed rules there or add competing rule files elsewhere.
- Root `README.md` remains the single changelog source and contains the current project description, state and version.
