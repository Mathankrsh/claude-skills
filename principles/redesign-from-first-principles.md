# Redesign from first principles

When a new requirement arrives, do not bolt it onto the existing design. Ask what you would build if the requirement had been there from the start, then move toward that.

- Read every affected file and understand the current design. Run `/research` for anything beyond one module.
- Ask: "If we were writing this from scratch with this requirement, what would we build?"
- Carry the change through every reference: callers, fields, frontend reads, docs, tests.
- Design the whole thing, then deliver it in small verified steps.

**Scope.** The from-scratch answer is a target, not a licence to rewrite. When it is bigger than the ticket, put both options to Mathan: the target design and the scoped fix, with the cost of each.
