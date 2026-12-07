# Build order

The merge sort lesson is available in [studio/](../studio/). Later milestones are proposals.

## 1. Make one lesson work end to end

Build a local merge sort lesson on [4, 2, 7, 2]. Make the array, recursion range, comparison reason and step controls work with a real, deterministic run. Show the identities of the two equal values so the student can see that their relative order survived. A learner should be able to follow a write, step back, resume, edit the input and restart. A cancelled run must never change the next run.

Start with semantic UI and a simple worker and player. Add one deliberate motion treatment to explain the merge. If a decorative scene is useful, give it a separate lazy loading boundary. Demonstrate narrow viewport, keyboard and reduced motion behaviour. Use the [UI skill](../.agents/skills/product-ui/SKILL.md) and [playback skill](../.agents/skills/algorithm-playback/SKILL.md). This slice can run locally using sample inputs before institutional identity is configured. It establishes no production unauthenticated write path.

## 2. Teach the other paradigms through the same player

Introduce one representative of each paradigm before adding the full examples. Add the DP table with labelled dependencies, a greedy timeline, and a Branch and Bound tree that distinguishes skipped decisions from collapsed display. Adopt the detailed and summary search modes after profiling a valid small case and a deliberately budget-limited case.

## 3. Connect the roles and challenge lifecycle

Add configured identity, role requests and grants. Build a staff draft → validate → publish flow and a student browse → attempt → result path tied to an immutable version. Add authorisation scenarios and a controlled publication race. Implement the actual checker after grading semantics are decided. Treat optional PDFs, rankings and achievements according to course priority and policy.

The local practice prototype now has a staff dashboard, a guided Merge Sort draft editor, public and hidden case controls, draft validation, student preview and a separate publication review. The merge-sort workflow uses the versioned practice API. The separate Python workflow also supports custom problems with standard input and output, published examples and a queued judge. It is enabled only for a configured environment. See the [Python judge guide](python-judge.md).

## 4. Prepare the hosted release

Run the browser workflows, profile a lower-power laptop, review the explanations with learners, verify failure messages and complete the Azure staging checks in A5. Record results after running them. Move any effect that competes with the browser worker off the workspace route or replace it with a lighter version.
