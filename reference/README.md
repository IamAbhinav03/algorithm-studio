# Course material

These are local snapshots so the workspace can be moved without losing its design context.

| Source | What to look up |
| --- | --- |
| [Assignment 4](A4_Em_Dash.pdf) | FR, NFR and ER IDs, workflow rules, eight algorithm analyses and DS6 replay costs |
| [Assignment 5](assignment-5/A5_Em_Dash.pdf) | Refined schema and contracts, Azure plan, test cases, symbolic execution and full wireframes |
| [Assignment 5 LaTeX](assignment-5/A5_Em_Dash.tex) | Searchable source. Its figures are beside it in assignment-5/figures. |
| [Reordered defence](Defence_Reordered.pdf) | Domain classes, design classes and sequences grouped by feature |
| [UML sources](uml/) | PlantUML source and SVGs. Use the pairs below to locate a specific interaction. |

| Feature | Key UML |
| --- | --- |
| Roles and sign-in | [Use cases](uml/01-usecases.svg), [identity classes](uml/02-auth-domain.svg), [contracts](uml/05-auth-contracts.svg), [role requests](uml/08b-role-requests.svg), [SSO](uml/09-sso.svg), [test sign-in](uml/10-test-login.svg) |
| Exploration | [Learning domain](uml/03-learning-domain.svg), [execution classes](uml/06-execution-contracts.svg), [player classes](uml/07-playback-contracts.svg), [run](uml/11-run.svg), [replay](uml/12-replay.svg) |
| Challenges | [Domain](uml/04-authoring-domain.svg), [services](uml/08-content-contracts.svg), [publish](uml/13-publish.svg), [permissions](uml/14-admin-feedback.svg), [submission](uml/15-submit.svg), [resources](uml/16-resources.svg) |
| System | [Components](uml/17-components.svg), [verification](uml/18-testing.svg) |

Some earlier diagrams show policy or transport choices that were open at the defence. See the [current product decisions](../docs/product.md) and [architecture plan](../docs/architecture.md) before implementing them.
