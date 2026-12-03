# Visual direction

The [design system](design-system.md) defines the current lesson UI. The notes below describe the earlier workbench exploration and remain useful for deciding which details belong in the full trace.

Proposed direction: **a working notebook with a live diagram**. Put the input, the current decision and the consequences close enough to read together. The personality comes from the diagrams, the rhythm of a lesson and details that help someone see a change.

## Two spaces

| Surface | What it should feel like | Visual treatment |
| --- | --- | --- |
| Public introduction or guided lesson | A short visual story that earns the student’s attention | One composition built around a real input. A generous diagram and a few lines of explanation. A clear way into the workspace. |
| Exploration workspace | A desk where a student can try, pause and revise | Quiet frame, readable values, persistent step controls. A compact reason panel beside the active structure, with deliberate motion only where state changes. |
| Catalogue, challenge, profile and staff forms | Easy to scan and predictable to operate | One dominant action per screen. Lists, tables and well-labelled forms for repeated records. Clear saved, empty, loading and error states. |

## Starting choices to prototype

Use a warm light surface (#F7F5EF), dark ink (#171C24), and a deep blue (#244CC7) for actions and the active step. Use labels and outlines for visited, current, queued and pruned states. Avoid relying on colour alone. Treat these as candidate tokens. Check contrast in real components, including focus, disabled controls, and diagrams. Try an editorial serif for the lesson title, a readable sans for controls and mono/tabular numbers for the trace. Keep the application to two font families if the mono face can be a system font.

On a wide viewport, put the diagram and the reason beside each other. Keep controls near the diagram and move input controls into a clearly labelled area. At a narrow width, show the same information in reading order. The data itself may need a scroll region, such as a large table. Keep the page and essential controls usable without sideways scrolling.

## What to draw first

1. Merge sort workspace: input → array and active range → current decision → back / next.
2. Knapsack workspace: capacity, current item, table dependencies and the two candidate values.
3. Large search: active path, one decision record and counts. Label “Pruned”, “Collapsed” and “Run stopped” distinctly.
4. A catalogue list and a challenge form. Demonstrate how the same type, spacing and controls work with almost no animation.

See [A5](../../reference/assignment-5/A5_Em_Dash.pdf) §9 for wireframes across roles. They describe information and controls. Use them as a route map when developing a visual system.

## Visual review

Open desktop and narrow layouts, keyboard through the full task and look at the error and empty states with real-length copy. Ask whether a screenshot still tells you which algorithm is running, what changed and what to do next. Remove filler badges, decorative eyebrows, placeholder metrics, stacks of rounded cards, generic background glows and effects that only appear in the demo screenshot.
