---
name: hard-review
description: "Review changes since a fixed point along three axes: documented Standards, agreed Spec, and concrete Regression risk. Use for branch, PR, or work-in-progress reviews where merge confidence depends on finding undisclosed behavior changes and real regressions without speculative issue hunting."
---

Three-axis review of the diff between `HEAD` and a fixed point the user supplies:

- **Standards** — does the code conform to this repo's documented coding standards?
- **Spec** — does the code faithfully implement the originating issue / PRD / spec?
- **Regression** — does the change break code *outside* the diff that shares functions, fields, or data with it?

All axes run as **parallel sub-agents** so they don't pollute each other's context, then this skill aggregates their findings. If this harness cannot spawn sub-agents, run the three reviews **sequentially in this order — Regression, Spec, Standards** — and keep each axis's findings strictly separate; never blend them into one list.

In this workspace, specs/plans live in `docs/superpowers/specs/` and `docs/superpowers/plans/`, decisions in `docs/adr/`, and small-change plans from `/implement` in `temp/<ticket>/plan.md`. The PR/MR body is an acceptable spec source when no spec file exists.

## Review posture

The goal is **merge confidence**, not finding volume. Review at the product-contract level first, then use code details to prove or disprove that contract.

Prioritize:

1. **Undisclosed behavior changes** — list every user-visible, operational, data, or shared-contract change in the diff and classify it as explicitly accepted by the spec or unapproved scope.
2. **Concrete regressions** — trace changed functions, fields, and contracts into unchanged consumers and report a regression only when a supported flow can now behave differently and evidence identifies the affected path.
3. **Documented standards** — judge code quality against the repository's written standards, not reviewer taste. Report only violations introduced by the diff.

An edge case is a finding only when it is part of a supported or observed flow, the diff creates a credible change in its behavior, and the impact is material. Omit generic hypotheticals, pre-existing debt, tooling-only noise, and style preferences that no documented standard requires.

For each behavior change, state one of:

- **Accepted** — the spec or an explicit user decision authorizes it. Keep it visible, but do not report it as a finding.
- **Unapproved** — the diff changes behavior beyond the accepted contract. Report it under **Spec** and trace its consumers under **Regression** when applicable.

### Chesterton's fence

Respect Chesterton's fence (`.claude/skills/principles/chestertons-fence.md`) in both directions:

- **Existing code the diff changes or removes.** A changed or deleted guard, branch, special case, default, field write, or retry needs a known reason. The reason can be the spec, an explicit user decision, or a commit or PR/MR that shows why the old code existed and why it no longer applies. Check with `git log -S` and `git blame`. If the diff changes such code and nobody agreed to the change or knows why the old code was there, report it as **Unapproved** under **Spec**, and trace what the old code protected under **Regression**.
- **Code the PR/MR itself implemented.** Before a finding tells the author to change or remove something the PR/MR built on purpose, find out why it was built that way. Read the spec, the plan, the ADR, and the commit messages. A finding that would undo an agreed decision must name that decision and give new evidence against it. Otherwise, drop the finding.

Include this review posture in every sub-agent brief, plus this line: "Do not invoke skills or spawn agents."

## Process

### 1. Pin the fixed point

Whatever the user said is the fixed point — a commit SHA, branch name, tag, `main`, `HEAD~5`, etc. If they didn't specify one, ask for it.

Capture the diff command once: `git diff <fixed-point>...HEAD` (three-dot, so the comparison is against the merge-base). Also note the list of commits via `git log <fixed-point>..HEAD --oneline`.

Before going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here — not inside two parallel sub-agents. The three-dot diff cannot see uncommitted work, so if `git status` shows changes in the reviewed files, say so and ask whether to commit them first.

### 2. Identify the spec source

Look for the originating spec, in this order:

1. Issue references in the commit messages (`#123`, `Closes #45`, GitLab `!67`, etc.) — fetch the PR body via `gh pr view` (backend `Adaptify-SEO/article-writer-cloud-repo`, frontend `Adaptify-SEO/adaptify-frontend`). Frontend MRs from before 2026-11-26 are on GitLab: `glab mr view <n> --repo hansjan_kamerling/ai-templates`.
2. A path the user passed as an argument.
3. A PRD/spec file under `docs/superpowers/specs/`, `docs/superpowers/plans/`, or `docs/adr/` matching the branch name or feature.
4. If nothing is found, ask the user where the spec is. If they say there isn't one, the **Spec** sub-agent will skip and report "no spec available".

### 3. Identify the standards sources

Anything in the repo that documents how code should be written, such as the repo's `CLAUDE.md`, `CODING_STANDARDS.md`, `CONTRIBUTING.md`, or this workspace's `dev-workflow/codebase-standard.md`. Add the `principles` skill index (`.claude/skills/principles/SKILL.md`) as a source of judgment calls: a principle finding is never a hard violation, and a written standard wins over it.

### 3b. Check for a lowered bar

Our tooling is thin: ruff on default rules, one ESLint config, no type checker, no CI. A change that quiets a check is easy to miss. Scan the diff, plus any local test files this work touched, for:

- new `# noqa`, `# type: ignore`, or `eslint-disable` lines, or a loosened `.eslintrc.json`;
- new swallowed errors: `except: pass`, a bare `except Exception` that only logs and continues on a write path, an empty `catch {}`;
- weakened tests: a deleted test, a removed or loosened assert, a new skip, an expected value changed to match the new output.

Report each hit under Standards with its location. A hit is fine when the change gives a reason that holds. Without one, it is a finding.
### 4. Run the three reviews

Spawn three parallel sub-agents if the harness supports it (one per axis); otherwise perform the three briefs yourself, sequentially, one axis at a time.

**Standards sub-agent prompt** — include:

- The full diff command and commit list.
- The list of standards-source files you found in step 3.
- The brief: "Report, per file/hunk where relevant, every diff-introduced violation of a documented standard. Cite the standard (file + rule). Distinguish hard violations from judgement calls. Existing debt and personal preferences are not findings. Skip anything tooling already enforces. Under 400 words."

**Spec sub-agent prompt** — include:

- The diff command and commit list.
- The path or fetched contents of the spec.
- The brief: "Build a behavior ledger, then report: (a) every intentional behavior change and whether the spec explicitly accepts it; (b) requirements that are missing or partial; (c) unapproved behavior in the diff; (d) requirements that look implemented but where the implementation is wrong; (e) Chesterton's fence: every existing guard, branch, special case, or default the diff changes or removes, with the reason it existed (from `git log -S` / `git blame`) and whether the spec or an explicit decision accepts the change. Mark a change Unapproved when nobody agreed to it or nobody knows why the old code was there. Before you suggest changing something the diff built on purpose, find the decision behind it, and keep the finding only if new evidence beats that decision. Accepted changes stay visible but are not findings. Quote the spec line or explicit decision for each classification. Under 400 words."

If the spec is missing, skip the Spec sub-agent and note this in the final report.

**Regression sub-agent prompt** — include:

- The diff command and commit list.
- The brief: "The diff is the suspect, not the search area; the victims are unchanged consumers. Report: (a) every changed function, field, or contract with consumers outside the diff, and verify each consumer; (b) every call site and data source for newly required inputs; (c) every stricter check and which previously accepted supported inputs now fail; (d) shared entry points such as jobs, triggers, or other surfaces whose behavior changes; (e) Chesterton's fence: for each removed or loosened guard, special case, or field write, find the state or incident the old code handled (`git log -S`, `git blame`, the original commit and PR/MR) and check whether that state still happens on a supported path. Verify claims mechanically where possible. Report only concrete supported-path regressions with an identified consumer and material impact; omit theoretical edge cases. Under 400 words."

### 5. Aggregate

Lead with a merge verdict. Then include `## Behavior changes` with every intentional change marked **Accepted** or **Unapproved**, so the user can see the complete contract without reading the diff.

Present the reports under `## Standards`, `## Spec`, and `## Regression` headings, verbatim or lightly cleaned. Do **not** merge or rerank findings — the axes are deliberately separate (see _Why separate axes_).

End with a one-line summary: total findings per axis, and the worst issue _within each axis_ (if any). Don't pick a single winner across axes — that's the reranking the separation exists to prevent.

## Why separate axes

A change can pass one axis and fail another:

- Code that follows every standard but implements the wrong thing → **Standards pass, Spec fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Spec pass, Standards fail.**
- Code that satisfies both but starves an unchanged consumer of a shared function or field → **Standards pass, Spec pass, Regression fail.** This axis exists because a diff-anchored review cannot see broken code that didn't change — we shipped exactly that once.

Reporting them separately stops one axis from masking another.
