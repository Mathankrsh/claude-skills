# Labs

An agency owner or team member opens My Account > Labs and switches a beta on or off for the whole agency. Google Business Profile is the first beta. Switching on applies at once; switching off asks first. Guests and white-label clients never see Labs, and the backend refuses them.

## Sub-features

- `labs-list`: the Labs section and one row per Labs beta, with a switch.
- `labs-on`: switching on writes the beta on the agency's team docs and removes members' own values.
- `labs-off`: switching off asks for confirmation; "Keep it on" changes nothing.
- `labs-refuse`: a guest gets 403, a beta outside Labs gets 404.

## How to get to it (user POV)

- My Account sidebar > "Labs" (`/seo/my-account?section=labs`).
- Agent: the My Account sidebar agent can list Labs betas and switch one.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Seed `seeds/labs.py` after the base seed.

- **Open.** `s.goto("/seo/my-account?section=labs")`. The "Labs" heading and a switch named "Google Business Profile" show, off.
- **On.** Click the switch. `teams/<owner uid>.gbpBeta` becomes true with `labsChanges.gbpBeta.by`; `users/<owner uid>` and `users/zz-labs-member` lose their own `gbpBeta`; `users/zz-labs-outsider` keeps `false`.
- **Off.** Click the switch: "Turn off Google Business Profile?" shows. "Keep it on" leaves the team on. "Turn off" sets `teams/<owner uid>.gbpBeta` false.
- **Refuse.** Sign up `guest@labs.test` on the Auth emulator and `POST http://127.0.0.1:8000/labs/switch` with `{key: "gbpBeta"}`: 403, and `teams/zz-labs-agency` is unchanged. Key `portfolioAgent`: 404.
- **Staff.** The owner's token plus an admin's token in `X-Admin-Authorization`: 200, and `labsChanges.gbpBeta.admin` is the staff uid. A staff token that does not verify: 403 and nothing changes.
- **Proof.** Screenshots `labs-off`, `labs-on`, `labs-confirm-off`, `labs-off-again`, `labs-375`, and the team and user fields read back.

## Gotchas

- The page reads the state from the live user and team docs, so the switch can lag the POST by a second. The recipe waits before reading `aria-checked`.
- Turning GBP on in the emulator starts no paid work: heatmap rounds run on Cloud Scheduler, which the bridge does not replay.
