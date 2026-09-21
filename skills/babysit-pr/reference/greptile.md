# babysit-pr reference: Greptile

Load this when watching or retriggering Greptile.

## Behavior

- Reviews once per PR automatically, then ONLY on explicit retrigger: a PR comment containing `@greptile review` (sidecar `comment`). Do this after every fix push.
- Output: one `greptile_summary` PR comment (confidence score 1–5 + verdict) edited in place, plus inline findings with P1/P2 badges. The summary's "Last reviewed commit" tells you which SHA it scored — stale until it matches the head.
- Some findings appear only in the summary under headings like "Comments Outside Diff". Re-read the whole summary after every push, not just inline threads.
- P1 = must fix before merge. P2 = fix or justify in-thread.

## Watching

- Check: `gh pr view <n> --json comments` for the greptile summary, compare "Last reviewed commit" with head SHA, read the score.
- Bot login is `greptile-apps[bot]` (NOT `greptile[bot]`) — filtering for the wrong login reads every delivery as "no summary".
- The summary is edited IN PLACE: a retriggered review does not post a new comment, it rewrites the ORIGINAL `greptile_summary` message. Score, verdict, and "Last reviewed commit" always live in that one message — re-read it after every retrigger instead of looking for a new one. Only inline findings spawn new comments.
- The external `Greptile Review` check and the summary comment are separate signals: the check can finish "fail" (greptile-side error, e.g. webhook/auth failure) with NO comment posted at all.
- A clean score (5/5, "safe to merge") is NOT the end of greptile's duty: after ANY new fix push — including fixes from another bot's findings — retrigger with `@greptile review`; the next rating replaces the old one in the same summary message. Only a clean rating whose "Last reviewed commit" equals the current head closes the bot out.

## Failure / no-delivery handling

- The check finishing "fail" without any `greptile-apps[bot]` comment, or a triggered review whose summary never lands within ~20 minutes, means the review did not deliver — NOT a code verdict.
- On failure: retrigger with a PR comment containing `@greptile review` (sidecar `comment`). Cycle: fire → wait up to ~20 min via the watch cron → still no summary → retrigger again. Max 3 retrigger cycles; after that flag the user (a persistent fail is a greptile-side integration issue, not reviewable evidence) and keep the normal watch cron alive.
- Never treat a check-level "fail" with no summary as a negative review verdict — only an actually delivered summary (score + verdict) counts.
