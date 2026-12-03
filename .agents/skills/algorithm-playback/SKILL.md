---
name: algorithm-playback
description: Design or implement Algorithm Studio algorithms, browser worker messages, trace events, replay, cancellation, comparison or Branch and Bound views.
---

# Keep execution and playback separate

Read [architecture](../../../docs/architecture.md), [A5 §6.3](../../../reference/assignment-5/A5_Em_Dash.pdf) and the [exploration UML](../../../reference/README.md). Use an explicit algorithm/version and validated input. Resolve deterministic tie breaks before designing an explanation.

- Emit typed events for actual operations. Keep meaning separate from the delta used to rebuild visual state. Example: a swap event explains why two values change places, while the visual state after it holds the full array and current highlights. Rendering can be swapped with a recording sink.
- Start with a complete state at sequence zero. Check run identity and sequence ranges before accepting batches. Reject gaps and overlaps for the current run without partially applying them. Ignore late batches from cancelled runs. Keep the queue bounded. Cancel work independently of playback pause.
- In detailed mode, keep periodic checkpoints. Restore the nearest earlier checkpoint and replay forward for a seek. Check that direct replay and checkpoint replay agree about values, highlights and counters. Detailed history can stop explicitly at its cap.
- In large search summary mode, keep exact counters and a bounded set of display decisions. Mark aggregated stretches and avoid promising access to discarded detail. Cap frontier memory separately. Preserve the same search decisions across both modes at the same logical budget. Timing budgets can stop the modes at different places.
- A collapsed node is a display state. A prune is a proved search decision. Show the bound and best feasible answer as they were at that decision. A timeout or cancellation reports incomplete unless the frontier establishes optimality. Knapsack prunes when a valid upper bound cannot beat the best value. TSP prunes when a valid lower bound cannot improve the best cost.
- Compare compatible algorithms on the same concrete input. Name the counters and separate computation time, trace processing and animation. An observed run does not establish a complexity bound.

For verification, pick an independent small oracle, a known transition and a failure path before making any correctness claim. See the [verification skill](../design-and-verification/SKILL.md).
