---
name: tdd
description: Test-driven development, one red-green slice at a time. Use when building a fix or feature test-first, writing a regression test, or choosing what and where to test.
---

# Test-Driven Development

TDD is the red → green loop. This skill makes the loop produce tests worth keeping: what a good test is, where tests go, when a test is not worth writing, and the rules of the loop. Consult every section before and during each cycle, not after.

Commands, runners, fake-Firestore patterns, and import gates are in `dev-workflow/testing.md`. The tests we write here stay local and never go to the team repos, so a PR states their results in words.

## What a good test is

A good test checks behavior through a public interface, not implementation details. The code behind it can change entirely and the test still passes. It reads like a spec: "a published article clears its publish error" says what the system does, and it survives a refactor because it does not care how.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for what to fake.

## Seams: where tests go

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Here that is usually a handler or helper function, a trigger entry point, a pure `lib/` function on the frontend, or a module-level `db` you swap for the fake.

**Test only at agreed seams.** Before writing any test, list the seams under test, each with a one-line note on what it catches and what it misses. When `/implement` runs this skill, the seams are in the plan Mathan approved. When run on its own, put the list to Mathan and wait.

A **correct seam** exercises the bug or behavior as it happens at the real call site. If the only seam available is too shallow, such as a unit test that cannot reproduce the chain of writes that caused the bug, a test there gives false confidence. Say so, and verify through `/verify` instead. A missing seam is itself a finding worth reporting.

## Is it worth the loop?

Some changes produce only tautological tests: config, glue code that passes a field through, a one-line Firestore write. For those, skip the new test and rely on `/verify`. Say which check replaces the test, and why.

A test earns its place when it can fail for a reason someone cares about: a field not cleared, a status set on one path but not its parallel path, an edge case such as a missing field, an empty list, or a duplicate Eventarc delivery.

No test is better than a bad test. A bad test mostly tests mocks, encodes the current implementation, depends on timing, or would be deleted right after it proved the fix.

## Anti-patterns

- **Implementation-coupled.** It mocks internal collaborators, tests private functions, or checks through a side channel. The tell: it breaks on a refactor when behavior has not changed.
- **Tautological.** The expected value is computed the way the code computes it, so the test passes by construction. Expected values come from an independent source: a known-good literal, a worked example, the ticket, or real production data.
- **Horizontal slicing.** All tests first, then all code. Bulk tests check imagined behavior. Work in **vertical slices**: one test, one implementation, repeat. Each test is a **tracer bullet** that responds to what the last cycle taught you.

## Rules of the loop

- **Red before green.** Write the failing test first. Run it and confirm it fails **for the intended reason**, with the assertion you expect. A test that fails on an import error or a typo has proved nothing. Then write only enough code to pass it.
- **One slice at a time.** One seam, one test, one minimal implementation per cycle.
- **For a bug, the repro comes first.** The first red is the reported symptom, as close to the real path as a cheap test allows.
- **A failing test means read the code first.** Decide whether the code or the expectation is wrong. Change a test only when its assumption is provably wrong, and say why.
- **Every new branch can go red.** After green, take each guard or condition the change added and invert it in place, after copying the file aside. Run the seam test, confirm it fails, then restore the file from the copy. A mutant that stays green means a test is missing. Restore from the copy, not with git.
- **Refactoring is not part of the loop.** It belongs to the review stage, after green.

**Report** the failing-before run and the passing-after run, each with its command and output. If no failing-before run was possible, say why and name the check used instead.
