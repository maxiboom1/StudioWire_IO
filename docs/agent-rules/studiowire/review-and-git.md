# StudioWire Review And Git Ownership

## Roles

- The owner defines scope and release targets, chooses the review source, and controls publishing/uploading.
- The implementation agent edits authorized files, maintains required documentation/version entries and runs appropriate non-Git validation.
- The reviewer evaluates the source the owner identifies as ready. Reviewer responsibilities are role-based rather than tied to a particular model name.

## Git Boundary

- Agents must not run Git commands, commit, push, create branches or create tags.
- Do not print Git commands as part of ordinary final output.
- Git is fully controlled by the owner. A task about local file editing does not change this restriction.

## Review Sequence

1. Implement the owner's authorized scope and report changes plus validation.
2. The owner prepares an uploaded source archive, pushed feature branch or latest pushed repository state.
3. Publication/source review starts after the owner identifies the prepared source as ready; do not infer permission to publish or message another reviewer.
4. Review that source and report actionable findings. Fixes follow the next versioned change when authorized.
5. Do not rewrite public history.

An explicitly requested local assessment can be performed before publication; it does not authorize Git operations or product changes.
