# Prove it works

Verify every output by checking the real thing directly. Do not infer from proxies, self-reports, or "it compiles".

**Why.** Unverified work has unknown correctness. Indirect checks, such as a log that looks fresh, a subagent's "done", or a cached screenshot, feel cheaper than direct observation. Acting on a wrong inference costs far more than checking.

- Read the written value back from Firestore, not the variable you meant to write.
- Check the deployed revision, not the merged commit.
- When verification fails, suspect the observation method before the system: wrong account, wrong branch, emulator versus production.

**Script the check when you can.** A script that reruns the same comparison beats a one-time look. Keep its output as an artifact a reviewer can rerun. `/verify` holds the method.
