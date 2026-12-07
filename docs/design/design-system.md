# Algorithm Studio design system

## Audience and purpose

Design for an undergraduate who has seen merge sort in class but still loses track of where values go. They may have five minutes before a tutorial, a phone, or a laptop with several tabs open. Prior knowledge and time are working assumptions. We have no student interview or usability data yet.

The first screen should give that learner one small decision they can make. Start with a real question, let them try an answer, show the result in place and offer a route to the full algorithm. Returning students can go straight to the full run. Editing inputs and inspecting counters belong there.

## Research behind the decisions

| Source | What changes in this design |
| --- | --- |
| [Bartosz Ciechanowski, Mechanical Watch](https://ciechanow.ski/mechanical-watch/) | Give marks and colours a concrete meaning. Place the explanation beside the part it describes. Introduce one mechanism before showing the whole system. |
| [Red Blob Games, A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html) | Show a small, real input early. The interaction changes the example that the explanation is about. |
| [Mayer and Fiorella, managing essential processing](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888) | Break the lesson into self-paced decisions. Playback is opt-in. |
| [Chi and Wylie, ICAP](https://doi.org/10.1080/00461520.2014.965823) | A click alone says little about understanding. Ask for a prediction, explain the rule and give the learner a new input to try. |
| [Maya Brennan, How to de-slopify your designs](https://uxdesign.cc/how-to-de-slopify-your-designs-4c40c57c1dc9) | Design the sequence and composition before picking components. Removing decoration from a dashboard still leaves a dashboard. |
| [W3C, Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) | The focused control needs to stay visible, especially as a number moves or a view updates. |

## Foundations

- **Ink** #202641 carries text and diagrams. **Paper** #fffaf0 carries the page. **Board** #e3eaff holds interactive pictures. **Action** #293caa marks primary actions and left-hand values when used as a dark outline. **Peach** #ffe0cc distinguishes the right half. **Yellow** #ffe591 marks the output. Text labels and original positions accompany colour.
- **Fraunces** for lesson questions and major headings. **Space Grotesk** for instructions, labels and controls. **IBM Plex Mono** for trace values and token positions. Heading sizes use fluid CSS. Body copy stays between 16 and 19 pixels and near 45–65 characters per line.
- Space on a 4px base. Group controls at 8–12px. Separate reading blocks at 24–32px. Separate lesson stages at 64–88px. Buttons have a 44px minimum height. Control corners 6–8px. Diagram surfaces can use larger corners to contain the drawing.
- Use outlines, a single paper offset on the opening diagram, and SVG paths that show actual relationships. Avoid decorative textures in the full trace. Use one strong colour for the action.
- Use a visible keyboard outline and real buttons for choices. Feedback stays near the choices, in a live region. Reduced motion keeps the same reveal and values with an immediate update. On mobile put the question before the picture and keep labels beside their values.

## Components

| Component | Use and states |
| --- | --- |
| Shared masthead | Studio wordmark links home. The other entries lead to the current lesson and sign-in. On a lesson, offer a jump to the full run. |
| Home | Show the kind of decision students can inspect and give them a direct way into the live lesson. Keep future material clearly distinct from available lessons. |
| Sign-in | Explain institutional access and give the prototype a clearly labelled demo route. Avoid input fields when the real sign-in will be handled by the institution. |
| Prediction | One question, two labelled choices, a reveal action and inline feedback. Unanswered → chosen or revealed → reset. No tally or grade. |
| Lesson path | Each lesson moves from a concrete opening question to an interactive visualizer, then a worked walkthrough with pseudocode and time/space costs. The section links keep those stages easy to find. |
| Paper token | Value and stable identity. Label the original position. Left, right and output are semantic variants. |
| Teaching diagram | Place the action at the point where the data changes. Show source, path and destination. Explain the choice in nearby text. |
| Trace player | Editable input, live diagram and step explanation. The strip holds playback, seeking, speed and restart. Keep the recursion map and counts secondary to the diagram. At narrow widths, the position range and phase controls stay available. |
| Error and empty states | Explain what went wrong and how to continue. Keep the learner's input and place where possible. |

The [token stylesheet](../../studio/src/tokens.css) is the implementation source. This lesson is the first application of the system. Apply the same reading order to a DP or search lesson using a different question and diagram.

## What to learn from students next

Give a learner the page without a tour. Ask them to predict the first placement, explain why the left copy stays first, and use a different input to find another tie. Watch where they hesitate and whether they use the full run. Repeat on a phone and with the keyboard. Record the observed problems before adjusting the design.
