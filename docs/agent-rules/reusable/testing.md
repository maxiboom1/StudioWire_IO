# Reusable Testing Rules

1. Tests protect behavior; they should not dominate the implementation or merely reproduce its internal structure.
2. Cover new domain rules, persistent schema changes, required migrations, transformations and state transitions with focused tests.
3. Add component tests for important interaction behavior. Prefer manual visual review for layout, spacing, color and drawing polish unless the change affects data integrity.
4. Do not add broad characterization coverage for unchanged behavior, large fixture matrices or browser scenarios for every visual adjustment merely to increase test counts.
5. Choose checks appropriate to the task. Broader compatibility, coverage, browser and packaging checks are appropriate for stabilization or release work.
6. Report what was actually checked, its result and any material gaps. Historical results and configured tests are not evidence of a current successful run.
