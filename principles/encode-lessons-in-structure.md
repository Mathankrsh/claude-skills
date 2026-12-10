# Encode lessons in structure

When you write the same instruction a second time, or see the same correction recur, turn it into structure instead of more text: a check, a test, a script, a type, or a fail-closed guard.

Fix it at the highest level that works:
1. The design, so the mistake cannot be made.
2. A type or a single source of truth.
3. A check or script whose error message names the fix.
4. A test.
5. Text in a doc or skill, last.

If the fix is structural, use only the structural fix. The instruction is the symptom.

If the lesson needs judgment and cannot be encoded, make the instruction more prominent and add an example of the failure. Prove a new check fails on a real past mistake before you trust it.
