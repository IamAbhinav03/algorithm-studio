# Motion and 3D plan

The test for a motion idea is simple: what will the student see more clearly after it moves? Give each scene a static view that tells the same story.

## Proposed signature scene: one merge

Use a short lesson that illustrates a real trace. Show two sorted runs in shallow spatial layers above an output row. Start with the first two heads highlighted. Move the chosen value into the output and keep its identity visible. At each beat, label what the algorithm compared and why the chosen value moved. As the lesson continues, bring the output into focus. End with **Try this input**, opening the flat workspace with the same example. Use native document scroll and explicit back / next controls. Scrolling can reveal predetermined moments of the same trace. It must never alter the algorithm or be the only way to navigate the lesson.

A CSS 2.5D or SVG version is a good first prototype. If perspective adds useful separation, try one lazy React Three Fiber scene with simple shapes, an anchored camera and no physics. Keep a static diagram at the same size while loading or when the scene cannot run. Put explanatory text and all controls in the DOM. The workspace can animate an array move or a branch decision with a much lighter treatment.

## Tool choices

| Need | First choice | When to reach further |
| --- | --- | --- |
| Highlight a comparison or move a value | CSS transform and opacity, or a short SVG transition | Motion for React when coordinated layout changes need more control |
| A guided lesson with depth | Native scrolling and a light CSS layer | GSAP ScrollTrigger only if the timeline genuinely needs coordinated stages. Scope it to that route and clean it up on exit. |
| Interactive spatial scene | CSS depth or SVG prototype | Three.js with React Three Fiber for real spatial relationships or a useful camera move |
| An isolated decorative or reveal effect | A small existing effect, checked against the page | React Bits is a component source. Adopt one effect at a time with a reason. |

### Where React Bits fits

- [Animated Content](https://reactbits.dev/animations/animated-content) is a candidate for bringing the lesson figure into view. Keep the content visible and usable before scripting and under reduced motion.
- [Tilted Card](https://reactbits.dev/components/tilted-card) is a candidate for a single introductory illustration. Keep hover optional and the main action outside the transform.
- [Ballpit](https://reactbits.dev/backgrounds/ballpit) is a useful performance and visual comparison. Its continuous background movement gives a learner no new information in the workspace, so leave it out of the workspace.

Read the chosen component source and check its dependencies and [current licence](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md). The official repository describes MIT + Commons Clause restrictions. Retain required notices and record upstream URL, revision, imported variant and modifications. Verify licence terms for the specific component and assets before adoption. Use the TypeScript variant that matches the project's styling. Review any generated diff before accepting it.

## Behaviour and performance

- Play, pause, step and seek always advance the same logical states. Reduced motion can swap transitions for instant state updates without dropping steps. Seek or restart snaps to the correct state and cancels in-flight visual work.
- Disable camera travel and scroll-linked transforms for reduced motion. Preserve visible information and keyboard order. If WebGL is unavailable or its context is lost, show the static view.
- Animate transforms or opacity where possible. Avoid reflowing the whole page on a scroll or frame event. Reserve canvas space up front, load it only for the route that uses it, and stop frame work when the scene is offscreen, tab hidden or idle. Use adaptive quality, modest texture and draw-call budgets and demand rendering where suitable.
- Check a lower-power laptop, touch controls and narrow screens. Record before/after bundle impact and browser traces. Examine frame work during playback, scrolling, cancellation and entering/leaving the route. Reject an effect that makes the actual lesson harder to use.

[React Three Fiber performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance) · [GSAP media queries and cleanup](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/) · [Motion and reduced motion](https://motion.dev/docs/react-use-reduced-motion) · [W3C animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
