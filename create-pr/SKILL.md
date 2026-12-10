---
name: create-pr
description: Use when session work is ready to push — creates a branch (mathan/ prefix), runs safety checks, stages only session-related changes, and opens a PR/MR. Use after code fix is complete and the user says to create a PR.
---

# Create PR/MR

Push session work and open a GitHub PR, backend or frontend, with a story-first description. The frontend used GitLab MRs until 2026-11-26.

**BEFORE YOU START**: Read `CLAUDE.md` from the Work root. Pushing a feature branch and creating the PR/MR need no approval. Never push to `main`.

## Detect Repo

| Repo | CLI | Command |
|---|---|---|
| `article-writer-cloud-repo/` | GitHub | `gh pr create` |
| `ai-templates/ai-templates/` | GitHub | `gh pr create --repo Adaptify-SEO/adaptify-frontend` (moved from GitLab on 2026-11-26; `origin` points to GitHub, the old remote is `gitlab`) |

## Step 1: Safety Checks

Run ALL before proceeding — stop and flag if any fail.

```dot
digraph safety {
  "git fetch origin main" -> "Branched from origin/main?";
  "Branched from origin/main?" -> "Rebase onto origin/main" [label="no"];
  "Branched from origin/main?" -> "Audit changed files" [label="yes"];
  "Rebase onto origin/main" -> "Audit changed files";
  "Audit changed files" -> "All related to this session?" [label="present list"];
  "All related to this session?" -> "Flag unrelated files" [label="no"];
  "All related to this session?" -> "Check no secrets staged" [label="yes"];
  "Check no secrets staged" -> "Ready";
}
```

1. **Fetch**: `git fetch origin main`
2. **Branch base**: `git merge-base --is-ancestor origin/main HEAD` — if fails, rebase: `git rebase origin/main`
3. **Changes audit**: List ALL changed files (`git diff origin/main --name-only`). Present to user. Every file must be related to this session's ticket.
4. **No secrets**: No `.env`, `fb-service-account*.json`, credentials in staged files.
5. **No test files**: Tests are local only — never include test files in the PR.

## Step 2: Branch Setup

**Naming**: `mathan/{ticket-slug}` — short, descriptive, kebab-case.

| Context | Action |
|---|---|
| On `main` | `git checkout -b mathan/{name} origin/main` |
| On generic worktree branch | `git branch -m mathan/{descriptive-name}` |
| Already on `mathan/...` branch | Keep as-is |

Good names: `mathan/fix-publish-duplicate-keyword`, `mathan/add-scan-limit-message`
Bad names: `mathan/fix`, `mathan/update`, `worktree/session-1`

## Step 3: Stage & Commit

- Stage specific files only: `git add <file1> <file2>` — never `git add -A` or `git add .`
- Review staged diff: `git diff --cached`
- Commit with concise message focused on the "why", not the "what"

## Step 4: Write PR/MR Description

### Writing standard

Draft the full description, then read and apply the `unslop` skill before presenting or sending it. Keep the language plain, human, product-first, and concise. Preserve evidence, caveats, and technical facts. Remove generic AI phrasing, puffery, vague claims, unnecessary headings, and dense jargon.

### Story-First Format

```markdown
## Why
{In 1-3 sentences, state whether this is a bug fix, improvement, or new feature, what product problem or opportunity prompted it, and the intended outcome. Derive this from the current thread and any relevant spec or plan. Check it against the final diff and label anything uncertain instead of inventing context.}

## The stories this fixes

| The story | What happens today | After this change |
| --- | --- | --- |
| {Real user/role doing a specific action} | {The failure or gap — product-level} | {Concrete improvement} |

## How it works
{Short plain-language mechanism that a reader can understand without opening the diff}

## What changed
{By flow or file — table or list}

## Non-goals
{What this deliberately doesn't do. Include places that do the same job and nearby bugs this leaves untouched on purpose, each with the reason. Include accepted review trade-offs.}

## Verification receipts
<details>
<summary>Evidence</summary>

{ALL evidence: log excerpts, query results, test output, before/after screenshots for UI.
Every key claim needs a receipt. Never trim evidence — fold it.}

</details>

## Rollout
{Deploy order, monitoring signals (log prefixes to search), rollback note}
```

For feature PRs, use `## The stories this enables` instead of `## The stories this fixes`.

### Story Table Rules

- Use REAL incidents from the ticket — not hypothetical personas.
- Each row = one specific user journey that was broken or missing.
- "What happens today" = the actual failure in product terms, not code terms.
- Multiple rows when the fix addresses multiple user stories.

### Evidence Rules

- Every claim needs proof: log excerpts, Firestore data, bot IDs, before/after comparisons.
- "The code looks like it would do X" is NOT a receipt.
- If the fix is partial, say so. If root cause is uncertain, say "suspected" not "confirmed."
- Include post-deploy verification commands (log queries with prefixes).

## Step 5: Present, Push, And Create PR/MR

1. **Show the user** the branch name, staged file list, commit message, and full description in your message. Then continue. Do not wait for approval.
2. **Self-contained check**: the body follows the team-facing rules in `CLAUDE.md`. No local paths, no local test files as proof, no session link.
3. Push and create:
   - `git push -u origin mathan/{name}`
   - Create PR/MR with the description (use HEREDOC for body)
4. **Return the PR/MR URL** with the change breakdown from `CLAUDE.md`: a one-line overview, then each file's behavior change and reason in plain English, with anything unagreed flagged.
5. **Update `CHANGELOG.md`** in Work root immediately after push.

## Common Mistakes

| Mistake | Prevention |
|---|---|
| Branch from local `main` | Always `origin/main` — local can be stale |
| Stage unrelated files | Audit file list against session work |
| Generic worktree branch name | Rename with `git branch -m` before pushing |
| Missing evidence | Every claim needs a receipt in verification section |
| Forget CHANGELOG | Update immediately after push — don't wait |
| Include test files | Tests are local only — never push to repo |
