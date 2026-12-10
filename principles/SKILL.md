---
name: principles
description: Index of engineering principles for design, fixes, and review, each with when it applies. Use when designing a fix or feature, choosing where a change belongs, judging a diff, or when a fix keeps failing.
---

# Principles

Each line names a principle and when it applies. Read the linked file in full before you apply one. When a principle shapes a decision, name it and say which choice it changed. Cite only principles whose file you read in this session.

These are judgment calls, not lint rules. A written rule in `CLAUDE.md` or `dev-workflow/codebase-standard.md` wins over a principle here.

## Fixing

- [Fix root causes](fix-root-causes.md). Debugging. Fix at the first wrong decision, not where the symptom shows. A guard is a fix only when the state it handles is legitimate.
- [Attack the premise](attack-the-premise.md). Two fixes that share one belief have both failed. Write the belief down and test it before a third fix.
- [Chesterton's fence](chestertons-fence.md). About to remove or change code you did not write, such as a guard, a branch, or an odd special case. Find out why it exists first.

## Design

- [Model the domain](model-the-domain.md). Stateful logic, code that branches a lot, or a shape assumption repeated across files. Put the domain in a structure, not in scattered conditionals.
- [Foundational thinking](foundational-thinking.md). Before writing logic. Get the data shape right first, so the code that follows is obvious.
- [Redesign from first principles](redesign-from-first-principles.md). Adding a requirement to an existing design. Build it as if the requirement had been there from day one.
- [Boundary discipline](boundary-discipline.md). Wiring validation or error handling. Check at system boundaries, trust data inside, keep logic in pure functions.
- [Typed boundaries](typed-boundaries.md). Designing a signature, or reading Firestore docs and API payloads. Parse raw dicts into a known shape once, at the edge.
- [Hyrum's law](hyrums-law.md). Changing a field, a status value, an endpoint response, or anything another reader can observe. Someone depends on it, even if no contract says so.

## Keep it small

- [Laziness protocol](laziness-protocol.md). Sizing a diff, or tempted to add a layer or abstraction. Smallest change that solves the problem, one source of truth per decision.
- [Subtract before you add](subtract-before-you-add.md). Ordering an addition or refactor. Remove dead weight first, then build on the simpler base.
- [Minimize reader load](minimize-reader-load.md). Code that is hard to trace. Count the layers and the hidden state a reader must hold, then cut them.
- [Migrate callers, then delete](migrate-callers-then-delete.md). Replacing an internal function or path while old callers exist. Move every caller and delete the old one in the same change.

## State and concurrency

- [Make operations idempotent](make-operations-idempotent.md). Handlers, triggers, crons, retries, and scripts. Running twice, or after a crash halfway, must reach the same end state.
- [Separate before serializing shared state](separate-before-serializing-shared-state.md). Two writers might touch the same doc, field, or file. Remove the sharing before you reach for a lock or transaction.

## Proof

- [Prove it works](prove-it-works.md). Before saying done. Check the real artifact, not a proxy or "it compiles".
- [Test behavior, not implementation](test-behavior-not-implementation.md). Writing, changing, or keeping a test. It must fail when behavior breaks and pass when only internals change.
- [Sequence verifiable units](sequence-verifiable-units.md). Multi-step work and how commits stack. Each small unit ends green before the next starts.
- [Explain the number](explain-the-number.md). Before trusting or reporting a measured number. Name what limits it, and rule out that it measured something else.

## Tooling

- [Build the lever](build-the-lever.md). Non-trivial or repeated work. Build the script that does or proves it, so a reviewer can rerun it.
- [Encode lessons in structure](encode-lessons-in-structure.md). The same correction a second time. Make it a check or script, not more text.

---

Adapted from pstack by Lauren Tan (MIT) and agent-skills by Addy Osmani (MIT).
