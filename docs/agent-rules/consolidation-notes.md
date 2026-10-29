# Agent Rule Consolidation Record

## Scope

The owner requested one rule location, reusable versus StudioWire-specific guidance, removal of old rule files, retention of the root README, and no application code or feature changes. The application/schema version remains `0.2.9.10` for this governance-only change.

## Removed Instruction Sources

The following sources were consolidated and removed from their old locations. Obsolete imperative prompts are not copied into an archive of competing instructions.

| Previous source                   | Disposition                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Root `AGENTS.md`                  | Detailed rules distributed; root discovery bootstrap subsequently restored                                |
| `docs/REVIEW_WORKFLOW.md`         | Review/Git, version policy and validation guidance consolidated                                           |
| `docs/0.2.8.x prompts/`           | Eight completed implementation prompts removed                                                            |
| `docs/0.2.8.11-0.2.8.14 prompts/` | Four completed implementation prompts removed                                                             |
| `docs/0.2.8.17-18/`               | Two completed implementation prompts removed                                                              |
| `docs/0.2.9.xx/`                  | Seven completed prompts and their implementation guide removed                                            |
| Root README policy sections       | Replaced by links to the central rules; project description, current state/version and changelog retained |

Durable import, architecture, UI and compatibility constraints were carried forward. Detailed current product behavior remains in the canonical specifications linked from the index.

## Decisions Preserved Or Clarified

- Git remains owner-controlled; the restriction is now directly discoverable from the rule index.
- Reviewer roles replace a hardcoded reviewer-model name; owner readiness and publication control remain unchanged.
- Initially the existing View-series compatibility commitment was preserved. The owner subsequently replaced it with current-format-only development policy; runtime legacy removal remains a separate step.
- The product-documentation release version policy remains visible. Existing planning/prompt maintenance and this owner-authorized governance-only change do not require application edits.
- Obsolete source pickers, per-placement resize/Scale controls, selection halos and on-canvas rotation requirements are not restored.
- The old automatic live per-port line proposal is historical research; current manual View lines have no engineering effect.
- The retained concept notes under `docs/Ideas/` are explicitly historical and non-authoritative. They are neither active rules nor an approved backlog.
- `docs/specifications/VALIDATION_RULES.md` remains the domain validation specification. Its name does not make it an agent-instruction file.

## Reference Repairs

Root `AGENTS.md` has been restored as a discovery-only bootstrap and is included in the source-package allowlist alongside `docs`. The version checker reads the central rule index and the relocated data-model specification.

The five product/technical documents now live in `docs/specifications/`; the roadmap lives in `docs/planning/`. Existing samples, Ideas, Drawing examples and icons remain in their owner-arranged locations. These are rules, documentation and maintenance-reference changes only; application code, schema, samples and runtime behavior are unchanged.
