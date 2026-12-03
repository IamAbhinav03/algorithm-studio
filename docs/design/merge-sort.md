# Merge sort lesson design

The earlier screenshot had a plain title-and-panels layout. It showed the original array, both source rows and the output in much the same form, with repeated labels and almost equal visual weight. A learner could read the explanation while still having to locate the actual comparison.

The new composition uses three related views inside one workbench. The small recursion map tells you where you are. The central drawing tells you what is changing. The right-hand text gives the reason. The two input lanes get different colours and explicit names. The active comparison appears between them, and a write moves the same numbered piece into the output. Other algorithm steps and reduced motion use a static drawing. The live diagram is SVG with shallow depth on the tiles. It runs without a WebGL scene or scroll effect.

## References applied

- Maya Brennan recommends defining the aesthetic and designing the flow before generating UI. The useful application here is to compose the split and merge states separately, with the same spatial grammar, before adding controls. [How to de-slopify your designs](https://uxdesign.cc/how-to-de-slopify-your-designs-4c40c57c1dc9)
- Alan West's examples of design tells are a way to question repeated pills, default card treatment and generic copy. Here the number tags identify original input positions. The counters come from the run. The diagram is the only place with spatial texture. [Nine tells from Slopstrap](https://dev.to/alanwest/how-to-make-your-website-not-look-ai-generated-9-tells-from-slopstraps-css-3a73)
- Red Blob Games places concrete input, explanation and interactive state close together. We use the same teaching principle for the tie in the default list, with a direct jump to that decision. [Introduction to A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html)

## Applying this to another algorithm

Start with three real frames that would be hard to explain in a sentence. Draw each frame before choosing labels or components. Identify where the learner can look for continuity between frames. Carry over the workbench shell and controls if they still fit. Let the central diagram change with the data structure. Review at least one intermediate frame, the end state and a narrow layout before calling the design ready.
