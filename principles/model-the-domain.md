# Model the domain

Encode the real domain in a data structure instead of scattering it across conditionals. A structure that matches the domain makes invalid states impossible and deletes branches. Choosing it at write time is cheap. Recovering it later reads as a refactor and gets deferred.

Reach for:
- A state machine, or one status field with known values, instead of scattered booleans that must agree.
- A typed model instead of loose parameters or the same dict shape assumed in several files.
- A map, registry, or lookup table instead of the same `if`/`elif` chain across files.
- A module organized around one body of domain knowledge instead of a sequence of steps. Execution order is not ownership.
- A small module that gathers repeated behavior, ownership, or invariants.

Do not force an abstraction. Prefer boring code if the current shape is clear, local, and unlikely to grow. Be skeptical of an abstraction that adds indirection without removing branches, duplicated rules, invalid states, or lifecycle risk.

**The sign you skipped this.** A new feature grows an existing `if`/`elif` chain by one more branch. Or a second boolean must stay in sync with the first, such as `publishDone` and `publishError` both being set at once.
