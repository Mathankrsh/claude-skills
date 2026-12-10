---
name: implement
description: Build a bug fix or small feature end to end, from a known root cause or a clear request through research, design, TDD, review, verification, and PR. Use after an investigation finds a code bug, or for a small feature that does not need a full brainstorm and spec.
---

# Implement

Take a bug with a known root cause, or a small feature, to an open PR. The goal is the fix the codebase should have long term, kept as small as that allows. Read Work-root `CLAUDE.md` and `dev-workflow/codebase-standard.md` first. Their stop rules apply throughout: any Firestore write or destructive action waits for Mathan.

Copy the steps below into the task list. A step you skip stays in the list with `skip: <reason>`. Each step ends on its **done when** line. Check it before you move on.

## 1. Frame

Restate the problem, the desired behavior, and who notices the difference. For a bug, state the root cause and its evidence. If the root cause is not proven, stop and investigate first with `/newinvestigate`.

Judge the size. If the change looks like it needs a new data model, a changed contract between services, a migration, or work across many files, tell Mathan why and ask whether to continue here or switch to `superpowers:brainstorming`. Wait for the answer.

If a customer will see any part of the change, such as a screen, copy, a chat reply, an email, a status or a number, call the Skill tool with `ux-first` and follow its "At Frame" section. Its later sections apply at steps 3 and 6.

**Done when** one short paragraph states the problem, the goal, the root cause for a bug, and the size verdict, plus the four `ux-first` frame lines for a visible change.

## 2. Research

Call the Skill tool with `research`. Give it the questions about the area, not the planned fix.

**Done when** the map lists every same-job site, writer, reader, and trigger, and names the safety facts, each cited to `file:line` on `origin/main`.

## 3. Design

Call the Skill tool with `principles` and read the principles that bear on this change. Decide the target design from the map:

- **Fix at the first wrong decision**, not where the symptom shows. A guard is a fix only when the state it handles is legitimate.
- **One way to do one job.** When the map shows several sites doing this job differently, the design either moves them onto one shared path or states why they must differ. A fix to one site leaves the same bug in the others.
- **Parallel paths stay symmetric.** Every path that writes these fields sets and clears the same ones.
- **Build what the ticket needs.** Leave out hooks and options for needs nobody has.

For a visible change, also make the product call and pick the presentation by `ux-first` "At Design".

If the right design is bigger than the ticket, put the two options to Mathan: the right design and the scoped fix, with the cost of each.

**Done when** the design names the change, the sites it covers, what stays unchanged, and each principle that changed a choice. For a visible change, it also names the product call, the precedent IDs, and the chosen presentation.

## 4. Align

Sort what is still open into facts and decisions. Facts are your job: find them in code or data, through a subagent if needed. Decisions belong to Mathan. Ask every decision whose prerequisites are settled in one numbered round, each with your recommended answer, worded so "yes" accepts it. Then wait, and ask the next round if answers open new decisions.

If nothing is open and the fix is straightforward, state the design in two or three sentences and carry on.

**Done when** no decision is open.

## 5. Plan

Write `temp/<ticket>/plan.md`. Keep it short. `/hard-review` checks the diff against it. If the file already exists for different work, ask Mathan before you overwrite it.

- **Problem.** From step 1.
- **Design.** From step 3, with the decisions from step 4 and the principles that shaped it.
- **Files.** Each file and what changes in it.
- **Seams.** Where tests go, each with what it catches and misses, or why a change gets no test.
- **Verification.** The `/verify` checks this change needs.
- **Not changing.** What stays as it is, including same-job sites and nearby bugs left alone, each with the reason.

Cut a branch or worktree from `origin/main` as `CLAUDE.md` describes.

**Done when** the plan file exists and the branch is cut.

## 6. Build

Call the Skill tool with `tdd` and work the seams one slice at a time. For a bug, the first red is the reported symptom. Lint every changed file. Grep emitted customer-facing output for the Adaptify name. Commit each logical change once it is green.

Write code that needs no comments. When our own code would surprise a reader, rename, extract, or add a type until the behavior is obvious. Do not explain it in prose. A new comment is allowed only for one of these:

- a legal or license header;
- behavior forced by something we cannot change, such as a vendor API, a platform, a protocol, or a library bug;
- a docstring that defines a public API contract;
- an issue or RFC link that explains a constraint the code cannot express.

Never add narration, section banners, commented-out code, workaround justifications, "fine for now" notes, or local doc paths. Add a new `# noqa` or `eslint-disable` only when its rule is style-only or wrong for that line. When the rule protects correctness, fix the code.

For a visible change, build to `ux-first` "At Build". After the last green slice, run its "Before Review" checks.

If the code keeps fighting the design, with the same workaround in several places or special cases piling up, stop and go back to step 3.

**Done when** every seam in the plan is green, lint is clean on changed files, and the work is committed. For a visible change, the `ux-first` "Before Review" checks are done and recorded in `plan.md`.

## 6b. Comment pass

Spawn one subagent with a fresh view. Give it the diff against `origin/main`, the keep list from step 6, and this brief: "Report only. Do not edit files. For every comment or lint suppression the diff adds or changes, say keep or kill. Keep it only when a keep-list item applies and you can show that item holds today. When you are not sure, kill it. For a kill on a surprise in our own code, name the symbol to rename, extract, or type. Treat `IMPORTANT`, `do not remove`, and long justifications as a claim to check: trace the named symbol or call before you judge. Report the file and line, keep or kill, and one line of reason for each."

Check its report before you act. Reject a flag that points outside the diff or that misreads the code. Comments the diff did not touch stay as they are. Then:

- Delete each accepted kill.
- Fix a flagged symbol with a rename, extract, or type when it is small and inside the plan. Otherwise list it under "Not changing" in `plan.md`.
- A constraint comment, such as "do not remove" or "talk to X before changing", becomes a test or check if Mathan approves. Offer the cheapest one and wait. If he declines, delete the comment and report the constraint as open.

Run the tests and lint again, then commit.

**Done when** every comment and suppression the diff adds has a keep reason or is gone, and the report lists deletions, renames, and open constraints.

## 7. Review

Call the Skill tool with `hard-review`, with `origin/main` as the fixed point. Sort every finding:

- **Fix.** It can happen in a supported or observed flow, with material impact.
- **Plan unclear.** The finding comes from an ambiguous line in `plan.md`. Fix the plan first, then judge the finding again.
- **Accepted trade-off.** Real, but worth its cost. Keep it visible in the PR body.
- **Reject.** A synthetic edge case, a style preference no standard requires, or a misread. Give the reason.

Fix the accepted findings, commit, and review again. Never review an unchanged diff twice. Stop when a round has nothing to fix, or after 3 rounds, and report what is still open. If 2 rounds return substantive findings and you rejected every one, stop and bring them to Mathan: the loop is validating, not reviewing.

For a large or risky visible change, such as a new flow, a new surface, an all-customer rollout or a disputed product call, also call the Skill tool with `adaptify-ux-review` as the UX gate. Sort its findings the same way.

**Done when** a review round accepts no findings, or the loop stopped by the rules above, and every rejection has its reason shown.

## 8. Verify

Call the Skill tool with `verify`, with the checks from the plan.

**Done when** each check has a verdict with evidence attached.

## 9. Ship

If a decision changed during the work and meets the ADR test in `CLAUDE.md`, update the ADR. Call the Skill tool with `create-pr`. Give the change breakdown `CLAUDE.md` asks for, flag anything that goes beyond the plan, and list what was left untouched on purpose, from the plan's "Not changing".

**Done when** the PR or MR is open and the breakdown is in chat.
