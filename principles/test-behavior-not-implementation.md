# Test behavior, not implementation

A test is a claim about what the code does for its users: a caller, an end user, or another service. Behavior is what they can observe: return values, errors, fields they can read back, and effects outside the code such as a doc written or a request sent. Implementation is what they cannot see: private helpers, internal call order, intermediate data.

Judge each test against two imagined edits:

- **Break the behavior.** Make the code return a wrong value, skip a write, or write twice. If the test still passes, it proves nothing. Usual causes: a loose assertion, an expected value computed by the code under test, or an assertion on data the test built itself.
- **Change the internals.** Keep every observable result and restructure underneath. If the test now fails, it is pinned to the implementation.

Keep tests that catch the first edit and survive the second. Rewrite or delete the rest. Derive the expected value from the requirement, not from a run of the code. Assert what the contract promises, no less and no more.

The contract decides. The payload a vendor API receives is behavior, because the vendor sees it. A call to an internal helper is implementation. The exact text of an error message nobody reads is implementation. The error type callers branch on is the contract.
