# UI refinement — 0.2.10.4

Implemented the owner's connector/frame presentation changes and current-iteration Load Sample requirement. Application and project schema are **0.2.10.4**; the template format remains **0.4.0**. No persistent engineering shape or compatibility policy changed.

## Changes

- Multi-channel origins use the configured connector icon. Removed branch ordinal text and repeated body labels; one centered I/O/channel-range label describes each physical connector and side. Mixed-direction subsets list their actual channels. Cable numbers, individual controls, logical port IDs and shared View anchors remain intact.
- Frame headers show `[Frame Type] Frame name` above a separator. Each installed card has one box spanning its full width. A two-slot and four-slot card now visibly occupy different widths.
- Frame drag/drop preserves the grabbed slot offset, previews the complete span and revalidates against the latest project before committing. Other-card overlap, bounds violations, stale sources and foreign payloads reject without moving equipment. Self-overlap is allowed; no swap or automatic displacement occurs. Existing Inspector controls remain the keyboard alternative.
- Load Sample opens StudioWire Engineering Demo: ten-slot frame, Audio Card at 3–4, Wide Card at 6–9, eight-channel audio fan-out, mixed GPIO, SDI wiring, physical cable types and two drawing Views. The production builder and checked JSON are deterministic and synchronized. The old basic example remains an explicit test fixture only.
- The standing workflow rule now requires refreshing the bundled sample each iteration. Owner prompts and the supplied image are archived.

## Verification

Only tests relevant to this version were run, following the owner's explicit testing instruction:

- Connector grouping/presentation and affected View anchors: 8 focused tests passed, plus Chromium alignment inspection.
- Frame drag helpers/grid/workspace: 10 focused tests passed; header and invalid native-drop feedback were retested after the browser checks exposed issues.
- Current Load Sample action, deterministic generation, JSON/validation contracts and affected sample consumers passed their focused tests.
- Two focused engineering UI Chromium scenarios passed, including proportional widths, four-slot/two-slot collision rejection, bounds rejection, valid drag, unchanged wiring/numbering/Views and reload persistence.
- Eight sample-affected Chromium scenarios passed; an ambiguous test selector was corrected and only that case rerun.
- TypeScript/build, scoped ESLint/formatting, sample/fixture validation and version synchronization passed. Visual inspection covered audio fan-out, mixed GPIO, frame slots and a drawing View.

No full regression suite, coverage run or release packaging was performed. The build retains its existing non-blocking bundle-size and Browserslist-age advisories. Git and publishing remain under owner control.

Use **Project actions → Load Sample** for the updated example and follow [the current acceptance walkthrough](acceptance-walkthrough.md).
