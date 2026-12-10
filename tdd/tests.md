# Good and bad tests

## Good: behavior through the interface

```python
# Verifies what callers observe: after success, the error is gone.
async def test_publish_success_clears_previous_error():
    bot = FakeBot(keywords={"kw1": {"publishError": "timeout", "publishErrorCount": 2}})
    await mark_keyword_published(bot.ref, "kw1", url="https://site.test/a")
    kw = bot.keyword("kw1")
    assert kw["publishDone"] is True
    assert "publishError" not in kw
    assert "publishErrorCount" not in kw
```

It tests what callers care about, uses the public function only, survives an internal refactor, and its name says what, not how.

## Bad: coupled to the implementation

```python
# Asserts the call you just wrote. Passes even if the wrong fields are written.
async def test_publish_calls_update(mocker):
    ref = mocker.AsyncMock()
    await mark_keyword_published(ref, "kw1", url="x")
    ref.update.assert_called_once()
```

Red flags: mocking our own modules, asserting call counts or order, testing private helpers, a name that describes how.

## Bad: tautological

```python
# The expected value is built the way the code builds it.
def test_slug():
    title = "Best Roof Repair"
    assert string_to_slug(title) == title.lower().replace(" ", "-")

# Good: an independent literal.
def test_slug():
    assert string_to_slug("Best Roof Repair!") == "best-roof-repair"
```

## Good: parallel paths stay symmetric

Our most common bug is one path setting or clearing a field that its sibling path forgets. One test can run every path and compare the result.

```python
PATHS = [publish_via_wordpress, publish_via_webflow, manual_mark_published]

async def test_every_publish_path_clears_the_same_fields():
    for path in PATHS:
        bot = FakeBot(keywords={"kw1": {"publishError": "x", "dontTrigger": True}})
        await path(bot.ref, "kw1")
        assert "publishError" not in bot.keyword("kw1"), path.__name__
```

## Frontend: pure logic with node:assert

```js
import assert from "node:assert/strict";
import { buildClusterExportRows } from "../src/lib/clusterExport.js";

const rows = buildClusterExportRows([{ id: "c1", isTopic: true, keywords: [] }]);
assert.equal(rows.length, 1, "a cluster with no keywords still exports its head row");
```

The frontend has no component test runner. Render bugs are verified through `/verify`, not here.
