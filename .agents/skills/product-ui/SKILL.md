---
name: product-ui
description: Design or review Algorithm Studio screens, visual hierarchy, responsive layouts, interaction states and accessibility. Use for design, frontend implementation and UI review.
---

# Design the screen around one task

Read the [design system](../../../docs/design/design-system.md), then the relevant wireframe in [A5 §9](../../../reference/assignment-5/A5_Em_Dash.pdf). The wireframe identifies what the screen must communicate. Turn it into an intentional composition.

1. Name the person, the next action and the evidence the screen needs to show. For a learner inspecting a prune, the evidence is the branch, its bound, the best solution and the actual comparison at that step.
2. Pick a representative input and real text. Try an example with duplicate values, long labels or a genuinely dense table. Use the data itself as the main visual.
3. Sketch the reading order, including where the next and previous controls live. On small screens keep the same order and information. Keep explanations near their graph, array or cell.
4. Reuse type, spacing, line style and state colours across routes. Check ordinary screens as well as the hero. Use semantic forms and buttons, visible focus, labelled tables and text for decisions.
5. Walk the task with pointer and keyboard. Review narrow and wide layouts, zoom, slow loading, empty, invalid, denied and interrupted states as applicable. Verify that the focus returns to a useful place after a dialog or error.

For a design review, report the concrete friction and propose a fix. “The focus leaves the step controls when the table updates” is useful. “Improve accessibility” sends the next person back to diagnose it. Use [motion-and-3d](../motion-and-3d/SKILL.md) when selecting effects and [plain-language](../plain-language/SKILL.md) when reviewing copy.


For algorithm lessons, design three real frames before selecting components. Review an intermediate frame at desktop and mobile widths. Ask which element moved, where it came from and why it moved. Fix the composition if those answers require reading a separate legend or hunting through duplicated panels. See the [merge sort design notes](../../../docs/design/merge-sort.md) for a concrete example.
