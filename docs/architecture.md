# Architecture

**Planned stack:** React and TypeScript with Vite. FastAPI and PostgreSQL for the application server and data. Use A5 §5 as the starting stack. Check compatibility and pin installed versions when development starts.

## Proposed locations when source code exists

| Location | Owns |
| --- | --- |
| web/src/algorithms | Pure TypeScript validators, algorithm implementations and operation counts |
| web/src/execution | Worker entrypoint, event message types, queue bounds, run and cancellation control |
| web/src/playback | Trace storage, checkpoints, pure state reducer and playback controls |
| web/src/features | Exploration, catalogue, challenge, profile and staff screens |
| api/app | Identity, authorisation, publishing, submissions, evaluation, feedback and resources |
| api/migrations | PostgreSQL schema and migration history |
| tests/e2e | Browser scenarios that cross frontend and backend |
| infra | Azure configuration and operations notes once deployment is in scope |

Keep algorithm code independent of React, the DOM, Three.js, the network and frame timing. Use typed messages at the browser worker boundary. An event describes a real step. A visual state describes everything visible at one step. The player uses events to rebuild a state. A renderer reads a state without changing algorithm decisions. See the [course UML index](../reference/README.md).

## Server boundaries

- Use a modular monolith with a server-side access check for protected actions, including direct PDF access and feedback. Institutional identity is keyed by provider issuer and subject. Check Google’s verified claims and configured eligibility policy. Never grant teaching access from an email shape.
- Drafts are editable. Publications create immutable versions. Publishing and accepting a submission must agree on the current version in a short transaction. An accepted attempt keeps its original version and uses a unique (student, submission ID) key. A retry with the same ID returns the existing receipt. A deliberate new attempt gets a new ID. Revision notifications help the UI refresh. The server check decides acceptance.
- Evaluate after acceptance. Save an explicit result or an operational failure. Only allowed public cases appear in the browser. Keep work needed for recovery visible in the design before picking an evaluation job mechanism.
- PostgreSQL owns metadata, records and permissions. Private Blob Storage holds PDF bytes. The server checks access on retrieval and reconciles leftover bytes if recording an upload fails.

## Hosting plan

The initial Azure plan in A5 §3 serves the React build and FastAPI over one HTTPS origin on Linux App Service. Use private networking and private DNS for PostgreSQL Flexible Server. Use managed identity for Blob, Key Vault for secrets and independent staging data and Google callback configuration. Choose a supported region and tiers after checking budget. Evaluate migrations in staging from a process with database network access. Keep a previous version available and rehearse restoration before publishing a release. Deployment stays a later task.

When revising this design, cite the affected A4/A5 requirement, note the trade-off and update the nearest source of truth. Architecture docs and UML should match the boundary, even if proposed operation names change before implementation.
