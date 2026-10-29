# StudioWire Repository Architecture

## Domain And State

- Keep reusable domain rules, validation, numbering, import/export and transformations outside React components, primarily under `src/domain`.
- Keep `src/state/projectReducer.ts` as a thin exhaustive dispatcher. Stable state/action/draft types live in `src/state/projectTypes.ts`, dependencies in `src/state/projectReducerContext.ts`, stamping in `src/state/projectStamping.ts`, and action families in `src/state/projectHandlers/*`.
- Keep `src/state/ProjectContext.tsx` as a React coordination layer. Public contracts, commands, initial restore, autosave lifecycle and file-transfer orchestration belong in focused state modules. `ProjectJsonInput` remains its own component.
- UI selection synchronization must not mutate engineering data. Normal project edits preserve the current workspace; explicit project lifecycle replacement resets stale transient UI state as specified in the product contract.

## Feature Boundaries

- Keep `SettingsWorkspace.tsx` a small coordinator. Panels own local form state; selectors and selection-fallback helpers live in focused settings modules.
- Keep Add Device split into pure draft/range/validation helpers, a focused form controller and typed presentation components. Do not fold presets, local row IDs, range previews, validation and JSX into one modal.
- Keep rack canvas/drop-target helpers, the rack controller hook and rack selector/elevation presentation separate.
- Keep navigator tree-model helpers, collapsed-key state and focused branch/item presentation separate.
- Reuse technical device/TB renderers across workspaces and Views. View geometry, routing and bounds belong in shared pure helpers; transient gestures, selection and history remain separate from persistent engineering records.
- Commit a continuous canvas gesture as one transaction. Preserve source-safe deletion, shared live geometry and the View-only history boundary defined in the product/data specifications.

## UI Conventions

- React, TypeScript and Vite provide the application runtime. Prefer shadcn/ui and Radix primitives with Tailwind styling.
- Reserve custom CSS for global tokens, shell/layout glue, engineering visuals and small exceptions not cleanly covered by the shared components.
- Use shared modal structure: header, scrolling form body and pinned standard footer/actions. Keep Folder creation/rename in app-native dialogs rather than browser prompts or alerts.
- Preserve current View interactions documented in the product specification: navigator drop, move-only placements, View-wide Device Size, and quiet handles-only pointer selection. Historical prompt controls are not requirements to restore.
