# Investigation Reference

## Finding the Bot

### By Website URL
```python
import asyncio
from dotenv import load_dotenv
load_dotenv()
from google.cloud import firestore

async def find():
    db = firestore.AsyncClient()
    for url in ['https://example.com/', 'https://example.com']:
        async for doc in db.collection('bots').where('publishParams.wordpressBlogUrl', '==', url).stream():
            d = doc.to_dict()
            status = "[DELETED]" if d.get('delete') else "[ACTIVE]"
            print(f"{doc.id} {status} — {d.get('companyName')} — userId: {d.get('userId')}")
asyncio.run(find())
```

### By Company Name
```python
query = db.collection('bots').where('companyName', '==', 'Company Name')
```

### From Bot → Everything Else
```python
bot = (await db.collection('bots').document('BOT_ID').get()).to_dict()

# Team member who owns it
user = (await db.collection('users').document(bot['userId']).get()).to_dict()

# Paying agency (team doc ID = agency owner UID)
async for team_doc in db.collection('teams').where('uids', 'array_contains', bot['userId']).stream():
    print(f"Agency owner: {team_doc.id}")
```

### Data Hierarchy
```
Agency (Team Owner) — has paidUser field
  └── Team (teams/{ownerUid}) — uids array of members
       └── Team Member (users/{uid})
            └── Bot (bots/{botId}) — userId points to TEAM MEMBER, not agency
                 ├── keywords/{id} — articles (subcollection)
                 ├── conversations/{id} — article content (subcollection)
                 └── crawls/{id} — research data (subcollection)
```

## Common Log Searches

Always use `--project=ai-templates`. Replace `BOT_ID` with actual ID.

```bash
# All activity for a bot
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID"' --limit 30 --project=ai-templates

# Autopublish
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID" AND textPayload=~"AUTOPUBLISH"' --limit 20 --project=ai-templates

# Auto-write
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID" AND textPayload=~"WRITE"' --limit 20 --project=ai-templates

# Publishing / WP fallback
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID" AND textPayload=~"wp-fallback|publish"' --limit 20 --project=ai-templates

# Skipped keywords (paused clusters, orphaned)
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID" AND textPayload=~"Skipping"' --limit 20 --project=ai-templates

# Errors only
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"BOT_ID" AND textPayload=~"Error|Exception|Traceback"' --limit 20 --project=ai-templates

# By log prefix
gcloud logging read 'resource.type="cloud_run_revision" AND textPayload=~"\\[AUTOPUBLISH\\]"' --limit 20 --project=ai-templates
```

## Key Bot Fields to Check

| Field | What to look for |
|---|---|
| `delete` | If set → bot is deleted/inactive |
| `autoPublishEvery` | `0`/`false` = pinned-only, `null` = disabled, `1+` = frequency |
| `publishParams.platform` | wordpress, shopify, webflow, duda, etc. |
| `publishParams.wordpressBlogUrl` | The site URL |
| `publishParams.publishManual` | Manual publishing mode |
| `autopublish.status` / `.done` | Last autopublish run |
| `autoplanning.status` / `.done` | Last autoplanning run |
| `dontTrigger` | If true → triggers are suppressed |

## Key Keyword Fields to Check

| Field | What to look for |
|---|---|
| `status` | added → crawled → written → publish_requested → published / discarded |
| `plannedDate` | When scheduled. No date = not on calendar |
| `pinnedDate` | true = manually pinned by user |
| `publishError` / `publishErrorStr` | Why publish failed |
| `publishFailureCount` | How many times it failed |
| `publishFallbackStatus` | pending → processing → success / failed / skipped |
| `topic_cluster` | Which cluster it belongs to |
| `isTopic` + `unscheduleClusterManual` | Both true = cluster is paused |
| `markForAutoWrite` / `markForAutoPublish` | Queued for automation |

## Common Ticket Patterns

### "Articles not writing / calendar empty"
1. Check `autoPublishEvery` is set and > 0
2. Count paused clusters: keywords where `isTopic=true AND unscheduleClusterManual=true`
3. Check keywords have `plannedDate` set
4. Check auto-write logs for "Skipping" messages

### "Articles not publishing"
1. Check `publishParams` — platform, credentials present
2. Check keyword `status` — stuck at `written`?
3. Check `publishFailureCount`, `publishFallbackStatus`
4. Check wp-fallback logs for errors

### "Content calendar looks wrong"
1. Calendar shows placeholder dates if no real `plannedDate`
2. Check actual `plannedDate` values in Firestore
3. Check `autoplanning.done` timestamp — has it run recently?
4. Check for orphaned keywords (no cluster assignment)

### "Site not crawling / training"
1. Check bot has `sourceUrl` set
2. Check crawls subcollection for status
3. Check logs for training errors

### "Can't login / access issues"
1. Check user doc exists in `users/{uid}`
2. Check `paidUser` field (agency owner) or team membership
3. Query `teams` collection — is user in the `uids` array?
4. Check for duplicate team docs (user in wrong team)

### "Publishing to wrong URL / wrong site"
1. Compare `publishParams.wordpressBlogUrl` with actual site URL
2. Check `sourceUrl` vs `sourceUrlCanonical` — which is the real one?
3. Check for WP options refresh needed (`refreshWpOptions`)

### "Duplicate articles"
1. Check `publishPostId` — same CMS post ID on multiple keywords?
2. Check for Eventarc amplification — multiple triggers for same write
3. Check `should_skip_eventarc_retry()` logs
