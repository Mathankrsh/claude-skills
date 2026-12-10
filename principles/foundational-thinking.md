# Foundational thinking

Structural decisions protect option value. Code-level decisions protect simplicity.

**Data shapes first.** Get the shape of the data right before writing logic. Name the fields, who writes each one, and every path that reads them. Choose the shape that fits the most common reads.

**At code level,** keep the structure in one place, not every line. Three similar statements still beat a premature abstraction. Prefer explicit over clever.

**Concurrency.** Before two actors share state, ask what happens if the other one changes it at the same time. If the answer is not "nothing", isolate it. See [separate before serializing shared state](separate-before-serializing-shared-state.md).

**Scaffold first.** If something helps every later step, such as a shared helper, a test fixture, or a seed script, do it first. Tests before fixes. Keep commits small and single-purpose.

Each change should land one coherent abstraction or deepen one that exists. Do not spread a new capability across callers as special-case coordination.
