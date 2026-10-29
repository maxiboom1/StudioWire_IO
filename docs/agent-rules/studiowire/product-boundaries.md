# StudioWire Product Boundaries

1. The current release line is a local, frontend-only broadcast engineering project editor.
2. Do not add authentication, accounts, a server, database storage or multi-user services in this release line.
3. Implement only capabilities authorized for the current task and release scope. The [roadmap](../../planning/ROADMAP.md) records current and deferred scope. Update those boundaries when the owner approves a new development phase.
4. Project engineering data is the source of truth. Generated drawings and future export artifacts are representations of that data.
5. Persistent Views are presentation data with live source references. View edits must not create, delete, connect, disconnect or renumber engineering records, or change location hierarchy or rack assignment.
6. Manual View lines use presentation anchors and free-text labels; they do not establish physical connectivity. Follow the current [product specification](../../specifications/PRODUCT_SPEC.md), not the superseded automatic live-line proposal.
7. Do not invent engineering entities, fields or relationships outside the documented model. A proposed model extension requires an explicit task and the documented contract-change process.
