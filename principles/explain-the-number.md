# Explain the number

Before you trust, report, or act on a number you measured, such as a speedup, a cost, a latency, an error rate, or an A/B result, explain it.

- **Ask "why not double?"** Name what bounds the result: the vendor's rate limit, a semaphore size, Firestore reads, the LLM's latency. Get it from logs, traces, or LangSmith, not from reading the code. If you cannot say why the number is not twice as good, you do not know what you measured.
- **List what else the number could be measuring,** and rule each one out. The usual suspects: errors counted as fast responses, cached or skipped work, code that never ran, a sample too small, and a time window that mixes two deploys.
- **Keep the evidence with the number:** the run count, the spread, and the limiter.

You skipped this when a number has no run count, no spread, or no named limiter.
