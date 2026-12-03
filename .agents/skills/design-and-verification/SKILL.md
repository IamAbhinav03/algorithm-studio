---
name: design-and-verification
description: Refine Algorithm Studio architecture and UML, implement protected workflow boundaries, or plan correctness and release verification using the course requirements.
---

# Check the rule at the boundary that owns it

Read [architecture](../../../docs/architecture.md), [product decisions](../../../docs/product.md) and the relevant [course diagram](../../../reference/README.md). Start with the domain rule. For UML, show the entities and their relationships, then define the interface operations. Draw the sequence only after the lifelines and message contracts are known.

For a changed workflow, write down the successful outcome, rejected outcome, failure halfway through and retry result. Tie those cases back to A4 IDs and use A5 §7 when choosing tests. Examples:

- **Algorithm:** enumerate the possible subsets of a small knapsack input and compare against the solution. Exercise overweight nodes, a bound equal to the incumbent and deterministic ties.
- **Symbolic execution by hand:** for a knapsack update, follow the branches “item too heavy”, “fits and improves” and “fits without improving”. Choose concrete inputs that satisfy each path condition. Keep this small enough to explain and pair it with independent expected results.
- **Publication:** use controlled transaction ordering to exercise “accept then publish” and “publish then accept”. Confirm a saved attempt keeps its exact version and a stale submission is rejected.
- **Retry and file access:** replay a submission ID after a lost reply and check that there is one attempt. Exercise owner and denied-role reads, including PDFs referenced by direct file ID. Keep synthetic data in fixtures.
- **Browser:** ask a student to compare two steps and then recover from a bad input. Where motion changes, exercise reduced motion and check that replay state survives interrupted transitions.
- **Azure:** follow A5’s staging and recovery plan when deployment is the task. Use real PostgreSQL for concurrency checks and controlled substitutes for failures in external services.

Choose white-box cases from rules and branches. Use black-box checks to verify what a user or API caller sees. Mark which cases were planned, implemented and run. Keep actual outcomes, environment and version with the evidence.
