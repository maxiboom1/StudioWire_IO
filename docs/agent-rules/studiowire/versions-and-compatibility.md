# StudioWire Versions And Compatibility

## Product Releases

- Active application and project schema versions use exactly four numeric components and must always match, including UI-only and product-documentation releases.
- Every implementation/change release has a target version. Update `package.json`, `package-lock.json` when present or affected, `src/domain/version.ts`, project JSON Schema metadata, current generated/sample data, current documentation and the root README changelog together.
- These are internal product versions; StudioWire IO is not published to npm as a package.
- Each implementation prompt normally corresponds to one final owner-published or uploaded review version. Review fixes become the next versioned change; public history is not rewritten.
- Planning and implementation-prompt document maintenance does not itself create an application release. The existing product-documentation release policy above remains in force.

The earlier owner-requested documentation reorganization retained `0.2.9.10` as a scoped historical exception. It does not exempt future product-documentation releases from synchronization. Current application/project version is `0.2.11.00`; independent template format is `0.4.0`.

## Development Compatibility Policy

Before the first production release, support only the current project and device-template schema versions. Do not maintain migrations, legacy import branches or legacy compatibility fixtures for internal development versions.

- Each new development version supports only its own project schema version; do not add identity migrations for earlier development versions.
- Apply the same current-format-only policy to device templates using their independent template schema version.
- Current-format structural/relational validation, JSON round-trip tests and data-safety checks remain required.
- Reject unsupported files with a clear version error. Preserve their contents and rejected autosave records for recovery; do not silently delete or overwrite them.
- Application and project schema versions remain coupled. Consequently, even a UI-only application version bump makes earlier project files/autosaves unsupported under this policy.
- Keep the active autosave key `studiowire.io.project.current`; removing old-version recovery does not authorize destructive handling of stored data.

## First Production Release

The first production release establishes the compatibility baseline. Subsequent releases preserve compatibility from that baseline forward, with migrations when actual schema changes require them. Abandoned development versions do not become supported production baselines.

## Current Runtime

The `0.2.10` engineering-model phase removed the former retained View migration chain and older template import branches. Only project `0.2.11.00` and template `0.4.0` are supported. Runtime does not read legacy storage keys or normalize earlier project shapes.

Unsupported/corrupt active autosaves remain untouched; access/read failures also block writes. Transient recovery state survives New Project, Load Sample and Import. Readable originals download exactly as stored. Only explicit confirmed replacement resumes autosave to the unchanged active key. Older files cannot be converted by editing version metadata.

Historical release descriptions in README/roadmap remain history, not compatibility promises. See [data model](../../specifications/DATA_MODEL.md), [validation specification](../../specifications/VALIDATION_RULES.md) and acceptance for current behavior.
