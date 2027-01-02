# dev-workflow-v3 domain model

Models the software factory workflow. A run starts from a GitHub issue and ends
with a pull request ready for a person. These are the steps in between:

1. Planning
2. Implementation
3. Verification
4. The review cycle

The workflow itself is deterministic. A model is called only where the result
can't be computed, so the value objects here contain the data each step passes on.
They also contain the 2 rules that must not change. A reviewer that already
approved is left out. The run stops after 3 review cycles.
