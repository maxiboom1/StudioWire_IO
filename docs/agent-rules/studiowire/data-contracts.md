# StudioWire Data Contracts

## Specifications And Numbering

1. Update [DATA_MODEL.md](../../specifications/DATA_MODEL.md) and [VALIDATION_RULES.md](../../specifications/VALIDATION_RULES.md) before implementing a persistent shape change or changed validation behavior.
2. Keep the JSON import/export format stable and documented within the compatibility commitments in [versions and compatibility](versions-and-compatibility.md).
3. Cable numbers must be unique per project. Skipped number gaps are reserved and cannot be reused. Preserve the documented distinction between reserved gaps and released allocations.
4. Keep current domain behavior in the canonical specifications rather than inventing additional engineering concepts in UI code or copying every validation rule here.

## Import Boundary

- Treat imported payloads as `unknown` until structural validation succeeds.
- Validate current-version JSON exactly as supplied. Do not hide invalid data with pre-validation defaults, normalization, field stripping or cleanup.
- Follow the current-format-only development policy in [versions and compatibility](versions-and-compatibility.md). Current runtime accepts only current formats, without legacy migration or legacy-key recovery. After the first production baseline, any required migrations must be explicit and must not mutate the caller's payload.
- Browser file import, storage recovery and CLI validation use the shared import pipeline. Failed file import preserves the open project and reports controlled, path-specific errors. Unsupported/corrupt autosaves and read failures block automatic overwrite until explicit replacement; preserve readable original contents for exact download.

## Device Templates

- Templates use semantic category and connector names, resolved against the project's settings.
- Never store project IDs, location/folder assignment, rack placement, cable prefixes/numbers, numbering ranges, planned cable IDs or cable records in a template.
- Populate an Add Device draft for review; never bypass normal creation, compatibility, uniqueness, validation or fresh allocation rules.
- Follow [DEVICE_COLLECTION.md](../../specifications/DEVICE_COLLECTION.md) and the template schema. The current template schema is `0.4.0`, independent of the project schema version. Older templates are unsupported. Preserve semantic connector topology and frame-card family/span; never instance frame/slot assignments.
- Images, pinouts and other attachments remain deferred until an explicitly requested portable asset contract exists.
