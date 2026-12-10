# What to fake

Fake only at **system boundaries**:

- Firestore: the in-memory fake in `tests/unit/fake_firestore.py`, passed in as `db` or `bot_ref`, or swapped in with `monkeypatch.setattr(module, "db", fake)`.
- LLM and vendor APIs: OpenAI, Gemini, DataForSEO, WordPress, Webflow, Stripe. Return realistic payloads, including the error shapes.
- Time and randomness.

Never fake our own helpers or the module under test. If a test needs that, the seam is in the wrong place.

## Where the fake lies

The Firestore fake models our assumptions, not the real service. It does not reproduce:

- the `in`-on-nested-map empty-result bug,
- gRPC hangs on large documents,
- security rules,
- the broken `AsyncTransaction.get_all`,
- Eventarc triggers firing on a write.

When the change depends on any of these, the test is not enough. Prove it on the emulator or with a real-data dry run through `/verify`.

## Designing for fakes

Pass dependencies in rather than building them inside:

```python
# Easy to test: the caller supplies db.
async def clear_publish_error(db, bot_id, keyword_id): ...

# Hard to test: a client built at import.
db = firestore.AsyncClient()
```

Some modules build clients at import. `helpers/cloud_functions.py` needs `PINECONE_API_KEY` set before import, and `helpers/publish.py` pulls in the LLM stack. Check with a scratch import first. `dev-workflow/testing.md` lists the gates.
