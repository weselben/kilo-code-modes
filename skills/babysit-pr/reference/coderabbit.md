# babysit-pr reference: CodeRabbit

Load this when watching, waiting on, or answering CodeRabbit.

## Normal behavior

- Fires on its own when a PR leaves draft AND on every push. No retrigger comment needed.
- Reviews land as `coderabbitai[bot]` review comments + an "Actionable comments posted: N" review body. It also maintains an auto-generated summary section INSIDE the PR body — the sidecar's `edit-body` preserves it; never hand-edit the body around it.
- Re-reviews are mostly silent: a clean re-review often posts NOTHING new (no review object, or an empty-body one). Only inline findings spawn new comments. Do not wait for a new message as proof — check the CodeRabbit check run ("Review completed"/"skipped") and the submitted_at of the newest review object, and compare the reviewed commit against head. "Already reviewed the last commit" on a trigger ack means the head was reviewed clean.
- Draft PRs are skipped entirely ("Review skipped: draft pull request").

## Rate-limit and failure state

The trigger ack comment is a LIVE STATUS MESSAGE: cr posts it as a NEW comment on every trigger ("Review triggered" / "I will review the current pull request changes"), then EDITS that same message as the review progresses — "Review started" → final state. The finished edit carries the verdict, INCLUDING failure detail (rate limit with reset hints, plan-quota text, or other error messages). Unlike Greptile (which can fail silently with no comment at all), cr always leaves its outcome in the ack — so re-read the ack in place before concluding anything; more info lands there over time.

- Failure detection: ack edited to contain "rate limit" / "Rate limit" / "retry" wording or another error message, OR the CodeRabbit check stays pending/absent long after a push while other checks finished.
- On rate-limit: read the stated TTL if present (cr's ack often carries reset info); default 60 min when unstated. ONE-SHOT cron at TTL expiry (+1 min buffer), pinned minute/hour, `recurring: false` — template `coderabbit-ratelimit-retry` in `crons.md`; it posts `@coderabbitai review` via the sidecar.
- ONE-SHOT follow-up 15 min after that — template `coderabbit-after-retry`: did a review land? Yes → continue the babysit loop (step 4). No → repeat the chain from the retry step, max 3 cycles, then flag the user (persistent failure is a cr-side/plan issue, not reviewable evidence) and keep the normal watch cron running.
- Never treat an ack ending in an error message as a negative code verdict — only a completed review (clean or with findings) counts.

## Plan-review sanity check (babysit step 5)

Before any local resolve work, post the planned fixes per finding as ONE sidecar comment **tagging every present review bot** (`@coderabbitai` AND `@greptile`; if another review bot appears in chat later, include it too — currently only these two), asking for confirmation of the reading. Wait via the `plan-review-wait` cron (crons.md). Agreement or two silent waits → proceed; objections → revise the plan first.

## Answering CodeRabbit

- Its questions are answerable in-thread: quote the line, answer, `@coderabbitai`. Use the sidecar `reply`.
- Wrong findings get a one-line "not valid because …" reply, not code.
