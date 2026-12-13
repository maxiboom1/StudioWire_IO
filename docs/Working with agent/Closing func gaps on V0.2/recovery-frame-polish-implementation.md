# Recovery and frame polish — 0.2.10.5

Application/project schema: **0.2.10.5**. Template schema remains **0.4.0**. Prompt and both reference screenshots are archived in the owner-prompt folder.

## Recovery controls and form

Recovery/export controls occupy the flexible header area instead of competing with the logo. Narrow viewports use a separate action row; controls remain available when the logo is hidden. Fixed a global input style that made the hidden import input viewport-wide and increased header scroll width.

The recovery form is content-sized with a 640 px maximum width, scrollable content, pinned wrapping footer and a normal 16 px acknowledgement checkbox beside its text. Disabled its inherited zoom animation, which temporarily displaced the fixed dialog outside narrow viewports. Download, cancellation and explicit replacement semantics are unchanged; opening/canceling preserves the original stored bytes.

## Frames, connectors and navigator

- Frame type/name header now sits inside the enclosure above slot numbers.
- Dropping on another installed card proposes an atomic exchange of the two original starting slots, retaining both slot spans. Both final spans must fit and avoid each other and all third cards; invalid or stale swaps change neither card. Empty/self-slot drops keep ordinary grab-offset movement. Wiring, IDs, allocations and View content are preserved.
- Shared D-sub icons are enlarged and rotated 90 degrees on the device border. Visible connector captions are removed, while accessible identities remain.
- Frames are expandable folder-like navigator branches; installed cards appear once beneath their owner in slot order. Unassigned/orphan cards remain discoverable. Selection/context actions and drag payloads are preserved; collapse state is transient and resets on project replacement.
- Refreshed Load Sample positions: Audio Card at 1–2 and Wide Card at 5–8. Their unequal spans can exchange safely; impossible placements remain rejectable.

## Relevant verification only

- Connector display and affected View anchors: 7 focused tests passed.
- Swap domain/state, drag previews and frame UI: 16 focused tests passed, including unequal spans, mutual/third-card collisions, cancellation and stale targets.
- Navigator model/rendering: 22 focused tests passed, including nesting/counts, disclosure versus selection, reset, context actions and drag payloads.
- Recovery interaction and current sample: 4 focused tests passed.
- Three Chromium scenarios passed: nested navigation/vertical icons/internal headers; native unequal-span swaps and impossible-swap rejection with exact wiring preservation/reload; recovery header/form at 1366, 1024, 760 and 390 px with unchanged original saved contents. Only the failing recovery scenario was rerun while correcting its layout.
- Build/TypeScript, scoped ESLint/formatting, current sample/fixture validation and version synchronization passed. Visually inspected the actual frame/tree, vertical connector, and desktop/mobile recovery form.

No full regression suite, coverage run, release packaging, Git or publishing operations were performed. Existing non-blocking bundle-size/Browserslist advisories remain outside this polish task.

Use **Project actions → Load Sample** and the [current walkthrough](acceptance-walkthrough.md) for owner review.
