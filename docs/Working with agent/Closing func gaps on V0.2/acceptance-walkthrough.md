# Engineering model acceptance walkthrough

StudioWire IO **0.2.11.00** uses project format **0.2.11.00** and device-template format **0.4.0**.

Use **Project actions → Load Sample**. The bundled StudioWire Engineering Demo opens in Planning with MTX output 1 wired to ATEM input 1. The sample builder lives in `src/domain/engineeringSampleProject.ts` and the checked project lives in `docs/samples/sample-project.studiowire.json`.

## Project modes

### Resize the MTX in Planning

1. Right-click MTX, choose **Edit Device** and open **I/O**. Expand IN and OUT in turn and change each Count from 20 to 40.
2. Check the preview before saving. The multiviewer should shift to V-081 through V-098 and the ATEM to V-099 through V-162.
3. Save. MTX output 1 should still reach ATEM input 1, now over V-041. The sample has two more SDI source channels, so the next free video number is V-165.
4. Open the mode menu and choose **Start Production**. Save a JSON backup if desired. Confirm the transition. Reopen MTX. The existing groups are protected. Appending a single AUTO video channel should use V-165.

### Replace a switcher in Upgrade

1. Load the original sample again. Choose **Start Production**, then **Start Upgrade**. Open ATEM and delete the device. Review the warning before confirming.
2. Open **Upgrade Changes**. Check the removed device and 65 retirements, comprising V-021 and V-059 through V-122. MTX output 1 should already have the new reservation V-125.
3. Add another video switcher called ATEM with a BNC video input. Wire MTX output 1 to it. Verify V-125 supplies the connection. The original switcher and its replacement should appear separately in the comparison.
4. Reload and inspect the comparison again. On a test copy, choose **Discard Upgrade**. The old ATEM and its original V-021 connection should return. Discard cannot undo physical work.
5. Start a fresh Upgrade. Try changing an occupied crosspoint directly. Compare the options to retain a connected cable or issue a fresh one, then cancel and check that the original connection remains intact. Repeat and apply the chosen route.
6. Choose **Complete Upgrade**, then **Last Upgrade Report**. Confirm the dated change list. For testing only, use **Reset to Planning** on a copy. The warning explains that the report and retired-number protection will be cleared.

## Other engineering checks

1. Load the sample again and run validation. Expect no errors or warnings. Locate Main Frame, Audio Card, Audio Destination, GPIO Device, Wide Card, SDI Source and SDI Monitor in the navigator.
2. Open Audio Card: one DB25 fans out to eight independently numbered branches A-001 through A-008. The shared D-sub icon is enlarged and vertical, with no visible DB25/# caption. The first two channels connect to Audio Destination; other branches are planned. Connect or disconnect one branch and confirm its siblings retain their numbers and connections.
3. Open GPIO Device: one configured D15 has eight input channels on the left and seven output channels on the right. Both shared connector labels identify the same physical connector. Each line has its own C-prefixed number.
4. Open Main Frame: its ten-slot overview shows Audio Card occupying slots 1–2. Open I/O: the frame's own Ethernet and reference interfaces appear independently from the card.
5. In Main Frame → Slots, drag the two-slot Audio Card to an empty pair of slots (or use Audio Card → Device Details). The frame shows the new occupancy; audio connections and numbers remain unchanged. Try an out-of-range start slot: the command is unavailable and explains the fit error. Dirty metadata must be saved or discarded before placement actions.
6. Open Settings → Cables. Choose a category, add a named physical type and inspect protected General. In the Cables workspace, change an eligible cable's type and filter the Cable type column. A-001 initially uses Shielded audio pair; A-002 initially uses General. Types from other categories are unavailable.
7. Inspect Settings → Frames and Connectors. Frame families match exactly. Used connector capacity cannot change; create a new entry for another capacity. A custom name such as D47 uses the configured channel count, never digits inferred from its name.
8. Load Sample again to restore Audio Card at 1–2 and Wide Card at 5–8. Drag Wide Card onto Audio Card: expect one atomic swap, with Wide Card at 1–4 and Audio Card at 5–6. Wires and numbers must follow their device identities. Try an impossible exchange or overflow: neither card may move. Collapse/expand Main Frame in the navigator: cards appear once beneath their frame. The frame header belongs inside the enclosure above slot numbers.

9. Open Audio breakout drawing: frame-owned I/O and the separate Audio Card/Destination diagrams remain live. Inspect at the supported Device Sizes. View drawing edits must not alter engineering connections or numbering.
10. Export JSON, reload, then reimport. Confirm card placement, channel identities, numbers, connections and cable-type selections persist. Ordinary device/TB workflows remain available.

## Boundaries

No pins, electrical suitability, rear modules, backplane routes or separately numbered harness trunks are represented. Replacing a card does not transfer wiring to another device identity. Older development project/template formats are rejected; readable rejected autosaves can be downloaded and remain protected until explicit replacement.

This document prepares the owner's walkthrough; automated verification and agent visual inspection do not constitute owner acceptance.
