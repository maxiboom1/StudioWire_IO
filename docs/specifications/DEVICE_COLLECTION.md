# Device Collection

StudioWire IO bundles reusable device/card templates under `collections/devices`. The current-only template schema is `0.4.0`, independent of project format `0.2.11.00`. Older formats are rejected without migration. Templates populate Add Device for review and never bypass normal validation or cable allocation.

## Folder Structure

Store each template at:

`collections/devices/<Manufacturer>/<Category>/<Model>/*.studiowire-device.json`

Folder names match manufacturer, primary category and model after trimming and case folding. One normalized manufacturer/category/model combination may occur only once.

## Template Contract

A template contains Device Name/sub-name, manufacturer, model, primary category name, nullable rack height and equipment capability. Standalone equipment uses `equipmentType: standalone`, null `frameTypeName` and `slotSpan: 1`. Frame cards use `equipmentType: frame_card`, a semantic frame family name, positive slot span and no independent rack height. Frame templates and frame cloning remain deferred.

Every ordered I/O interface contains:

- I/O Name, category name, connector name and summarized direction.
- Physical `connectorCount`, expected `connectorMode`, `channelsPerConnector` and total `count`.
- One actual `channelDirections` entry per ordered channel, in connector-major/channel-major order.
- Cable Label Pattern, nullable Device Port Label Pattern, nullable complete manual device-label array and effective hex color.

Total count equals connector quantity times expected capacity. Actual directions are input/output/bidirectional; differing directions summarize to Mixed. Manual labels, when present, match total count and contain no empty labels. They remain presentation-only and never replace cable labels.

Templates reject unknown properties and never store project IDs, location/folder/rack assignment, frame/slot instance placement, cable prefixes/numbers, numbering ranges, planned cable IDs, cable records or selected cable types.

## Compatibility And Loading

Semantic category, connector and frame-family names resolve against project Settings after trimming and case folding. Compatibility reports all missing/ambiguous names, invalid connector-category assignments, missing category prefixes, capacity/mode mismatches and missing/ambiguous frame families before changing the draft. Loading never changes Settings or partially loads incompatible models.

A compatible template fills Add Device with hardware/topology, no runtime identity or placement, and fresh category-derived ranges. The operator reviews and submits the normal form. An unassigned card keeps its family/span and may later be installed in a compatible frame.

## Export Workflow

Right-click a standard device/card and choose Export Device Template. Export resolves project IDs to semantic names, preserves connector quantity/capacity and ordered directions, includes effective labels/colors and reports its intended collection path. Place the file there, run `npm run validate:collections`, then restart or rebuild so Vite includes it.

Invalid bundled entries stay visible for diagnosis but cannot load. Run collection validation after template edits. Images, datasheets, pinouts, rear views, rack-face assets, vendor locks and template update propagation remain deferred until separate contracts exist.
