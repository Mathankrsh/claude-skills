# Subtract before you add

When changing a system, remove complexity first, then build. Code is a liability, not an asset: every line needs reading, testing, and fixing. Its value is what it does.

Leave the design slightly simpler, behind the same or a smaller surface, than you found it.

- Remove before you construct.
- Cut to the minimum before you polish.
- Design for observed usage, not speculative edge cases.
- Add no validators, parsers, or guards beyond what the real flows need.
- When the same job can be done with less code, the extra code should go.

Removal follows [Chesterton's fence](chestertons-fence.md): know why it exists before you delete it.
