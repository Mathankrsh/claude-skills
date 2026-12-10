# Chesterton's fence

If you find a fence across a road and do not know why it is there, do not tear it down. Find out why first. Then decide whether the reason still holds.

**Why.** Odd code is often a scar from a real incident: a guard for a customer's broken data, a retry for a flaky vendor, a field cleared for a frontend view. Removing it without the reason brings the incident back.

**Before you remove or change it, answer:**
- What is this code's job? What calls it, and what does it call?
- What state or input does it handle, and does that state still happen in production data?
- Why was it written this way? Run `git log -S '<snippet>'` and `git blame`, and read the commit and the PR or MR.
- Is the same handling missing from a sibling path, which would make it a fix to copy, not a fence to remove?

If you cannot answer, you are not ready to change it. Read more, or ask Mathan.

**With one way to do one job.** When several sites do the same job differently, the differences are fences. Find the reason for each before you merge them into one path. Some differences are bugs. Some are real requirements.
