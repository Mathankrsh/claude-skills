# Blocked team invite

An agency owner invites an email to their team from My Account > Team Members. If that email already has its own subscription, which includes a trial, the `/add-team-member` trigger blocks the invite. It sends the invitee "Team invite needs a different email" and moves the email from `teams.emails` to `teams.blockedInviteEmails`. The owner sees the row as "Invite blocked" with the reason, and can only remove it. The blocked person's login no longer matches the team, because the frontend finds teams by `emails array-contains`.

## Sub-features

- `invite-blocked-move`: the trigger moves a blocked email to `blockedInviteEmails` and sets `lastMembershipMutation.action = blocked_invite_email_moved`.
- `invite-blocked-row`: Team Members shows the "Invite blocked" pill and the reason, and the row menu offers only Remove from Team.
- `invite-blocked-remove`: Remove clears the email from `blockedInviteEmails`.
- Control: an invite to an email with no account stays in `emails` and shows Pending.

## How to get to it (user POV)

- My Account at `/seo/my-account`, then the Team Members item in the sidebar.
- Invite Team Members, type the email, Invite Member.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Seed `seeds/blocked-team-invite.py` adds `users/zz-verify-paid-agency-owner` with `email: owner@paid-agency.test` and `subscriptionStatus: active`, so the block decision needs no Stripe call.

- **Block.** Invite `owner@paid-agency.test`. Read back `teams/<uid>`: the email is in `blockedInviteEmails`, not in `emails`.
- **Row.** Reload Team Members. The row shows "Invite blocked" and the reason, and does not show Pending.
- **Control.** Invite `new-member@client.test`. It stays in `emails` and shows Pending.
- **Remove.** Open the blocked row's menu. Change Role is hidden. Remove from Team, then confirm. `blockedInviteEmails` is empty, and the control invite is untouched.
- **Before.** `EXPECT_OLD=1` on origin/main: the blocked email stays in `emails` and shows Pending forever.

## Gotchas

- My Account opens with no section selected. Click the Team Members sidebar item first.
- The email gate blocks Mailgun, so `send_email` raises, and that `/add-team-member` call returns 500 locally. The move runs before the send, so the team state is still right.
- Rerunning on the same emulator: reset the team with `fs.py set teams/<uid> '{"emails": ["test@adaptify.dev"], "blockedInviteEmails": []}'`.
- The Firestore emulator failed to start on 2026-11-18 with "Unable to establish loopback connection". Setting `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\Users\Public\jdktmp` fixed it.
- Port 3000 may be held by another session's dev server. Use `LOCAL_FRONTEND_PORT=3100` for both `verify-up` and `drive`. The doctor still probes 3000.
