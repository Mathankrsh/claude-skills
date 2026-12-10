# White-label edit lock

An agency user opens My Account > White-label settings and clicks a section to edit it. The page puts a lock on the team so a second team member sees "<email> is currently editing these settings" and cannot edit until the lock frees or goes stale after 5 minutes. The same user in another browser tab must not be blocked by their own lock. The WordPress plugin white-label config shares the same lock.

## Sub-features

- `wl-lock-take`: clicking a section takes the lock for the user.
- `wl-lock-same-user`: a second tab of the same user is not blocked and can take the lock over.
- `wl-lock-other-user`: a fresh lock held by another email blocks every tab of this user.

## How to get to it (user POV)

- Sidebar My Account, then White-label settings, at `/seo/my-account/white-label-settings`.
- Click the box under DOMAIN to start editing.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Base seed only; the test user owns `teams/<uid>`.

- **Take the lock.** Tab A opens the page and clicks the DOMAIN box. `teams/<uid>.whitelabelEditLock` gets `email: test@adaptify.dev` and an `ownerSessionId` starting `session-`.
- **Same user, second tab.** Open a new page in the same browser context, so it gets a new sessionStorage and a new session id. Open the same path. No banner shows. Clicking the DOMAIN box moves `ownerSessionId` to tab B.
- **Other user.** `fs.py set teams/<uid>` with `whitelabelEditLock: {email: other@agency.dev, ownerSessionId: session-other, timestamp: <epoch ms now>}`. Both tabs show the banner naming other@agency.dev.
- **Proof.** Screenshots of tab A and tab B, and the `whitelabelEditLock` field read back after each step. `EXPECT_SAME_USER_BLOCKED=1` runs the "before" check on origin/main, where tab B is blocked by the user's own email.

## Gotchas

- A new tab must be a new page, not a reload. A reload or a duplicated tab keeps the same sessionStorage and the same session id.
- `fs.py` turns only a top-level `"now"` into a server timestamp. For the nested lock, pass the timestamp as epoch milliseconds; the hook accepts a number.
- The second page does not get the session's production Firebase block on its own; the recipe adds the same route.
- Clean up: the recipe sets `whitelabelEditLock` back to null.
