# Separate before serializing shared state

When concurrent actors might write the same doc, field, or file, first ask whether they need the same object at all. If not, remove the sharing. When the sharing is real, serialize it in structure, not by convention.

**Why.** Concurrent writes cause races that are intermittent, hard to reproduce, and expensive to debug. A handler and a webhook both writing one flag is a common one here.

1. **Find the shared write target:** a bot doc several triggers update, a field both a cron and a webhook set, a file two scripts write.
2. **Default: give each writer its own target.** Separate fields or subcollection docs, merged only where they are read. Two writers each setting their own field on one doc with `update()` is safe. Two writers rewriting the same map with `set()` is not.
3. **Only when one shared target is a real invariant,** serialize it: a Firestore transaction, a single owning writer, or ordered steps. Treat "we need a lock" as a design smell to check, not the default answer.

Prove transaction code on the emulator, not on a fake.
