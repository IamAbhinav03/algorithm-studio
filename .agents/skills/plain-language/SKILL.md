---
name: plain-language
description: Write or edit student-facing explanations, examples, labels, error messages, help and project documents for Algorithm Studio. Use to remove generic AI prose while preserving the underlying facts.
---

# Explain the step a student can see

Start with the reader’s question. Use a real value or action before an abstract term when possible. Keep the standard term so students can connect the explanation to class.

- For a trace step, write what happened and why from the event payload. Use the same verbs as the controls. Put formulas and caveats next to the claim they qualify.
- For a message, state what happened, what was saved or kept if it matters, and what the person can do. Be careful around network outcomes. If delivery is uncertain, say so. Avoid telling a student their answer was lost unless the system knows.
- Read aloud once. Delete filler openings, hype, disguised repetition, vague authority and generic adjectives. A short label can stand alone. Use varied sentence length only when it suits the idea. Preserve the user's approved voice and terminology in material they already wrote.
- Derive explanations from known state and calculations. Never invent benchmarks, proof, measurements or test results. Keep policy-dependent claims tied to the approved policy. Avoid a runtime dependency on generated narration.

| Situation | Example |
| --- | --- |
| A real prune | “This branch can reach at most 17. We already have a packing worth 18, so we skip it.” |
| A run reaches its cap | “Stopped after 5,000 nodes. Best route found so far: 42. The search ended before proving it was the cheapest.” Use actual values and reason from the run. |
| Invalid capacity | “Enter a capacity of 0 or more.” |
| Student needs the new revision | “This challenge was updated while you worked. We kept your answer here. Open the new version to check what changed.” Only promise retention when implemented. |

See [writing research](../../../docs/design/research.md#writing-and-skill-research) for the sources behind this workflow.
