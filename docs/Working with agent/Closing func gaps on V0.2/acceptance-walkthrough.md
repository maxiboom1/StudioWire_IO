# Engineering model acceptance walkthrough

Target: StudioWire IO application/project schema **0.2.10.3**, device-template schema **0.4.0**.

The representative project is produced by `src/test/engineeringProject.ts` through the same domain commands used by the application. A ready-to-import copy is saved at `C:/Users/alex/.codex/visualizations/2026/12/11/01a26416-83c6-7df1-8ebf-d5f958f40670/engineering-acceptance.studiowire.json`.

## Walkthrough

1. Import the acceptance project. Validate: expect no errors or warnings. The navigator contains Main Frame, Audio Card, Audio Destination and GPIO Device.
2. Open Audio Card: one DB25 fans out to eight independently numbered branches A-001 through A-008. The first two connect to Audio Destination; other branches are planned. Connect or disconnect one branch and confirm its siblings retain their numbers and connections.
3. Open GPIO Device: one configured D15 has eight input channels on the left and seven output channels on the right. Both shared connector labels identify the same physical connector. Each line has its own C-prefixed number.
4. Open Main Frame: its ten-slot overview shows Audio Card occupying slots 3–4. Open I/O: the frame's own Ethernet and reference interfaces appear independently from the card.
5. Open Audio Card → Device Details. Set Start slot to 6 and choose Move Card. The frame now shows occupancy in slots 6–7; audio connections and numbers remain unchanged. Try an out-of-range start slot: the command is unavailable and explains the fit error. Dirty metadata must be saved or discarded before placement actions.
6. Open Settings → Cables. Choose a category, add a named physical type and inspect protected General. In the Cables workspace, change an eligible cable's type and filter the Cable type column. A-001 initially uses Shielded audio pair; A-002 initially uses General. Types from other categories are unavailable.
7. Inspect Settings → Frames and Connectors. Frame families match exactly. Used connector capacity cannot change; create a new entry for another capacity. A custom name such as D47 uses the configured channel count, never digits inferred from its name.
8. Open Engineering drawing: frame-owned I/O and the separate Audio Card/Destination diagrams remain live. Inspect at the supported Device Sizes. View drawing edits must not alter engineering connections or numbering.
9. Export JSON, reload, then reimport. Confirm card placement, channel identities, numbers, connections and cable-type selections persist. Ordinary device/TB workflows remain available.

## Boundaries

No pins, electrical suitability, rear modules, backplane routes or separately numbered harness trunks are represented. Replacing a card does not transfer wiring to another device identity. Older development project/template formats are rejected; readable rejected autosaves can be downloaded and remain protected until explicit replacement.

This document prepares the owner's walkthrough; automated verification and agent visual inspection do not constitute owner acceptance.
