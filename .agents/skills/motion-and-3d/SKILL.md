---
name: motion-and-3d
description: Plan, build or review 3D, parallax, scroll scenes, React Bits effects and state transitions for Algorithm Studio. Use when selecting a motion stack or diagnosing motion cost and accessibility.
---

# Make movement explain something

Start with [the motion plan](../../../docs/design/motion.md). Name what should become easier to see and the precise route where it belongs. Sketch start, change, end and the static equivalent. For an existing effect, inspect its code and dependencies before importing.

- Tie teaching motion to real playback state. A timeline or mesh never decides an algorithm outcome. Use stable element IDs so swaps and equal items remain recognisable through transitions. A seek, cancel or restart must leave the screen at the correct state even if a previous animation has not finished.
- Start with the lightest effect that communicates the idea. Use an isolated scene for WebGL. Keep labels and controls in the DOM, allow a static fallback, and retain ordinary scroll and keyboard navigation. Mount the scene only where it is needed. Stop loops and remove listeners when they are no longer needed.
- Treat scroll as one optional way to progress through a guided lesson. Use a sticky illustration only if it fits naturally and the text remains readable in document order. Avoid pinning the working interface or tying academic progress to a gesture.
- Check reduced motion and no-WebGL paths before tuning polish. Check frame work and bundle size on a representative device with the worker active. Include keyboard and touch in review. The app should still teach the same decision when the effect is off.

Read the React Bits and library notes before selecting an effect. If it is worth importing, record upstream version/source, licence and local changes alongside the dependency decision. When proposing multiple effects, say which one carries the learning objective and remove competing motion.
