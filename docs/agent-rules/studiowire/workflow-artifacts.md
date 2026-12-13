# StudioWire Workflow Artifacts

Save each owner task prompt verbatim in `docs/Working with agent/alex prompts`, using a timestamp and sequence in the filename. Preserve attachment references and archive supplied reference images with the prompt. Include clarification answers. Do not archive system/developer instructions as owner requests.

Place all planning and proposal documents in `docs/Working with agent/Closing func gaps on V0.2`. Keep canonical specifications in `docs/specifications` and link to them from plans rather than creating competing specifications. Prompt and planning-document maintenance does not itself create an application release.

During a read-only planning mode, defer these writes until file changes are permitted; then backfill the available owner prompts and approved plan before implementation.

Refresh the bundled Load Sample project on every development iteration so it demonstrates that iteration's relevant functionality without requiring an external demo import. Keep the checked sample JSON synchronized and validate it. Stable focused test fixtures may live separately under `src/test`; they must not determine the product's default sample.
