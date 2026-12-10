# Minimize reader load

Maintainability is the work a reader must do to understand code. Track two things: **layers to trace** between the question and the answer, and **state to hold** in their head. Line counts and "clean architecture" are proxies. Reader load is the thing.

- **Collapse layers** that cost more than they save: wrappers with one caller, adapters with no second implementation, indirection nobody needed.
- **Each layer must change the abstraction.** A layer that repeats the same arguments adds load without hiding anything.
- **Shrink state scope.** Prefer pure functions over mutation, locals over module globals. Derive a value instead of keeping two copies in sync.
- **Name the invariant once,** at the boundary, not in every consumer.
- Before adding a layer or a piece of state, ask whether it removes at least as much load elsewhere.

**The test.** Can a new reader answer "where does this field come from?" and "what can change it?" in under 30 seconds? If not, cut layers or cut state.
