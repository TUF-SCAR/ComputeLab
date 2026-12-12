# ComputeLab V2 research

Research snapshot from December 12, 2026. ComputeLab's local checkout and public GitHub head were both at [`562cbd78`](https://github.com/TUF-SCAR/ComputeLab/commit/562cbd782907db045655bed0bcea58668aa2dc10). The [deployed home page](https://computelab.onrender.com/) displayed all four lab placeholders. The plans below build on the existing React/Vite, Supabase, and Render foundation.

| Document                                                            | Decision supported                                                          |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [Algorithms and data structures](algorithms-and-data-structures.md) | Independent deterministic traces, range validation, and testable counters   |
| [Programming](programming.md)                                       | Real Python with release-gated isolation. C is the next curriculum priority |
| [Databases](databases.md)                                           | SQLite in a Worker, distinct results, walkthroughs, and plans               |
| [Digital circuits](digital-circuits.md)                             | Pure combinational topology and truth tables first                          |
| [Shared architecture](shared-architecture.md)                       | Reuse registry, workspace, learning metadata, and explicit saves            |
| [Curriculum alignment](curriculum.md)                               | AP C-23 and AP ECET evidence and confidence levels                          |
| [Licensing and attribution](licensing-and-attribution.md)           | Reference-only boundaries and obligations before bundling                   |
| [Implementation plan](implementation-plan.md)                       | Deadline checkpoints, release gates, and owner decisions                    |
| [Verification](verification.md)                                     | Browser smoke results and local isolated fixtures                           |
| [Deferred UI and UX](deferred-ui-ux.md)                             | Design backlog and routing reports verified against the shipped app         |

## Research coverage

The [reference register](../references.md) indexes all supplied starting points. Findings are identified as pinned source inspection, visible repository metadata, documentation, hosted behavior or feasibility tests. Head dates are evidence of activity at the observed revision, not guarantees of maintenance or published release compatibility. No third-party engine, UI or asset was incorporated.

### Cross-laboratory platforms and independent sources

- **OpenLabs**, [`ffcd69fe`](https://github.com/HackerYard/openlabs/commit/ffcd69feb3d76034d107f968e22b89416f9422e2), November 2026 head. The Next/React TypeScript platform separates its lab route and graph math. The inspected file contains a force-directed layout step, pairwise repulsion and reusable graph calculations. This supports a separate renderer and domain math, with a layout cost for every pair of nodes. Read-only access is available. The license reserves rights, so use only as a reference. A separate demo was not verified. [graph math](https://github.com/HackerYard/openlabs/blob/ffcd69feb3d76034d107f968e22b89416f9422e2/app/components/computer-science/dsa/graph-algorithms/lib/graphMath.ts#L52-L125) · [license](https://github.com/HackerYard/openlabs/blob/ffcd69feb3d76034d107f968e22b89416f9422e2/LICENSE)
- **NIET Virtual Lab** and **CompuKitchen** were accessible hackathon entries. NIET describes multiple subject-specific sandboxes. CompuKitchen describes eight small simulations presented with consistent interaction patterns. These are product/demo claims and give ideas for staged labs. An underlying source revision, issue history, performance and reuse permission were not established. [NIET Virtual Lab](https://devpost.com/software/niet-virtual-lab) · [CompuKitchen](https://devpost.com/software/compukitchen)
- **Graphviz on GitLab** was accessible as a layout reference and surfaced an EPL-2.0 repository label. The review used its project metadata only. Native Graphviz adds a separate integration path and is unnecessary for the initial fixed layouts. [Graphviz project](https://gitlab.com/graphviz/graphviz)
- **Community research** found indexed Reddit discussions about Pyodide's browser deployment and storage trade-offs. The direct discussion did not open in the Codex Browser session. Decisions about runtime isolation and storage rely on pinned source and official vendor/browser documentation. The author's old Python Tutor paper URL failed DNS resolution, and the ACM publication page supplied verifiable provenance instead. [ACM publication record](https://dl.acm.org/doi/10.1145/2445196.2445368)

Development budgets favor original pure TypeScript for algorithms and circuits, a pinned SQLite wrapper, and a conditional Python runtime. The wider laboratory catalogue can use the same registry and progress records later.
