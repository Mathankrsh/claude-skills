# Typed boundaries

Our data arrives as untyped dicts: Firestore docs, Eventarc payloads, LLM JSON, vendor responses. Each piece of code that reads `doc.get("field")` with its own default makes its own guess about the shape. When the guesses differ, two paths disagree about the same record.

- **Parse once at the edge.** Turn the raw dict into a known shape, such as a dataclass, `TypedDict`, or Pydantic model, in one function. Downstream code reads that shape.
- **One default per field.** A missing field gets its default in the parse function, not at every reader.
- **Give meaning-carrying strings one source.** Status values, platform names, and collection names live as constants or an `Enum` in one module. Grep before you type a new literal.
- **Derive from the owner.** When one file owns a shape, such as an API response model or a frontend projection, derive from it instead of writing a parallel one.
- **Make impossible states unrepresentable** where it is cheap. One status field beats two booleans that must agree.

This is a direction for new and changed code. Do not convert a module you are not otherwise touching.
