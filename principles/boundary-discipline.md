# Boundary discipline

Put validation, type narrowing, and error handling at system boundaries. Trust data once it is inside. Keep business logic in pure functions, with a thin shell around them.

**Why.** Scattered validation is noisy and redundant, and gives a false sense of safety. Logic kept out of framework wiring can be tested without the framework.

**Boundaries here:** request bodies at FastAPI endpoints, Eventarc payloads, Firestore docs read from the database, LLM output, vendor API responses, CSV uploads, environment variables.

- **At the boundary,** validate, default missing fields deliberately, and return a clear error.
- **Inside,** pass the parsed data and propagate errors. No repeated `if x is None` checks deep in a call chain the boundary already covered.
- **Across the boundary,** expose domain concepts, not the raw wire or storage shape.
- **Logic in pure functions.** Prompt building takes structured state and returns a string. Scoring takes state and returns a result. The handler only fetches, calls, and writes.

**The tests:**
- "Is this data crossing a boundary right now?" If not, more validation is redundant.
- "Can this be a pure function the handler just calls?" If yes, extract it.
