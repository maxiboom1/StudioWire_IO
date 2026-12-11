# StudioWire IO Agent Rules

This directory is the single maintained home for agent instructions in this repository. The rules are organized for human review and for reuse in other projects.

Read every rule file listed below before starting repository work. Then read the product specifications relevant to the task. The current user's explicit instructions take precedence over these repository rules; historical prompts and attached conversations do not authorize implementation.

## Entry Point And Discovery

The root [AGENTS.md](../../AGENTS.md) is the default discovery bootstrap: it directs agents to this index and its linked rule files. Detailed rules remain centralized here. The root README also links here. No global agent settings are changed.

## Reusable Coding Rules

These files contain general practices without StudioWire entities, versions, repository paths, or commands. They can be copied and reviewed for another project.

| File                                       | What to review                                                      |
| ------------------------------------------ | ------------------------------------------------------------------- |
| [Architecture](reusable/architecture.md)   | Separation of concerns, pure logic, decomposition and module size   |
| [Testing](reusable/testing.md)             | Behavior coverage, proportional tests and visual verification       |
| [Task workflow](reusable/task-workflow.md) | Feature, stabilization and release work; scope and reporting        |
| [Cleanup](reusable/cleanup.md)             | Temporary outputs, recursive hygiene and safe filesystem boundaries |

## StudioWire-Specific Rules

| File                                                                   | What to review                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Product boundaries](studiowire/product-boundaries.md)                 | Local-only scope and engineering versus presentation data           |
| [Repository architecture](studiowire/repository-architecture.md)       | Named module boundaries and UI conventions                          |
| [Data contracts](studiowire/data-contracts.md)                         | Numbering, imports, templates and specification changes             |
| [Terminology](studiowire/terminology.md)                               | UI wording, code naming and documentation names                     |
| [Versions and compatibility](studiowire/versions-and-compatibility.md) | Version synchronization, development policy and production baseline |
| [Validation gates](studiowire/validation-gates.md)                     | Existing commands, gate layers and cleanup                          |
| [Review and Git](studiowire/review-and-git.md)                         | Owner control, review roles and Git restrictions                    |
| [Workflow artifacts](studiowire/workflow-artifacts.md)                 | Verbatim owner prompt archives and planning document locations      |

## Canonical Product Specifications

These documents remain outside this directory because they describe the product and its data contracts, rather than how an agent should work. Consult them instead of duplicating their full contents in agent instructions.

| Document                                                    | Authority                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Product specification](../specifications/PRODUCT_SPEC.md)  | Current application behavior and UX contracts                             |
| [Data model](../specifications/DATA_MODEL.md)               | Persistent entities, fields and relationships                             |
| [Validation rules](../specifications/VALIDATION_RULES.md)   | Domain validation behavior and issue codes; not an agent-instruction file |
| [Device collection](../specifications/DEVICE_COLLECTION.md) | Template format and collection workflow                                   |
| [v0.2 acceptance](../specifications/V0_2_ACCEPTANCE.md)     | Maintained acceptance scope and verification evidence                     |
| [Roadmap](../planning/ROADMAP.md)                           | Version boundaries and deferred capabilities                              |
| [Root README](../../README.md)                              | Project description, current state/version and single changelog           |

Executable contracts remain in the schemas, TypeScript types, tests and tool configuration. Follow the existing [ESLint](../../eslint.config.cjs), [Prettier](../../.prettierrc.json), [TypeScript](../../tsconfig.app.json) and [script](../../package.json) configuration rather than maintaining parallel copies of their settings here.

## Consolidation Record

[Consolidation notes](consolidation-notes.md) record which old files were removed, which decisions were preserved, and the limited versioning exception for this owner-requested documentation reorganization. They are a record of this change, not an additional implementation prompt or feature backlog.
