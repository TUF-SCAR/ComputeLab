# Scope and roadmap

## Foundation

V1 provides the application shell, four laboratory descriptions, account and settings pages, learning dashboard, saved experiment records, Supabase persistence, security verification, and a deployed Render Static Site. The project targets an initial release before January 1, 2027 with minimal recurring maintenance.

## V2 laboratory planning

Technical discovery is recorded in the [research overview](research/overview.md) and [reference register](references.md). The [implementation plan](research/implementation-plan.md) defines the proposed schedule, release gates and decisions for the owner.

## V3.3 and release sequence

1. The local V3.1 implementation includes the [Algorithms and Data Structures lab](algorithms-lab.md) with 19 experiments, progress, explicit account saves and isolated tests. The owner reviews and commits this work.
2. V3.2 establishes the [educational code standards](educational-code-standards.md) and adds the [browser-local SQLite lab](database-lab.md). Check real execution, worker recovery, and result and walkthrough labeling before release.
3. V3.3 adds the [Digital Circuits laboratory](digital-circuits-lab.md) with the one-bit constructor, combinational lessons, truth tables and verified construction challenges. Sequential circuits require their own engine and testing gate.
4. Validate the future Python runner in its separate static origin. Editable execution depends on verified isolation and mobile recovery. Real execution of fixed instructor-authored Python with editable data is the approved fallback.
5. Freeze feature scope before final regression checks. Keep December 31 for fixes. Any release before January 1, 2027 depends on completed verification and owner approval. Reassess which workspaces fit the time after each phase.
6. Schedule the deferred [UI and UX backlog](research/deferred-ui-ux.md) after the functional workspaces stabilize.

This sequence assumes a single implementation stream. See the [approved project decisions](project-decisions.md).

Additional laboratories and an administrator dashboard remain future scope.
