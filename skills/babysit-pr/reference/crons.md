# babysit-pr cron templates

Every cron prompt starts with the SAME preamble (flow assurance):

> Load the babysit-pr skill and reference/<name>.md first, then follow it.

Replace `OWNER/REPO#N`, `<head-sha>`, ids, and times. One-shot crons pin
minute/hour/dom/month and use `recurring: false`; watch loops are recurring.

---

## watch-bots (recurring, every 10 min) — reference: reviews.md + greptile.md + coderabbit.md

```
Load the babysit-pr skill and reference/reviews.md first, then follow it. Also
load reference/greptile.md and reference/coderabbit.md — this watch covers all bots.
Watch PR OWNER/REPO#N (head <head-sha>) for review activity newer than the last fix commit:
- CodeRabbit: coderabbitai[bot] review comments/reviews after the push (auto-fires on push; if a rate-limit notice appears, switch to the coderabbit-ratelimit-retry one-shot flow in reference/coderabbit.md).
- Greptile: greptile_summary whose "Last reviewed commit" matches <head-sha> (score + findings, including "Comments Outside Diff").
- Any other bot or human review comment.
Also: gh pr checks N --repo OWNER/REPO.
Answerable questions/ambiguity → quote-reply in thread with @mention via scripts/gh-pr.mjs reply; user-level ambiguity → reference/chat-handoff.md.
When the self-review run finished AND all present bots posted: babysit-pr step 5 (plan-review comment tagging @coderabbitai, then plan-review-wait). Nothing new: stay silent.
```

---

## review-run-watch (recurring, every 2 min) — reference: reviews.md

```
Load the babysit-pr skill and reference/reviews.md first, then follow it.
A pr-review run for PR OWNER/REPO#N is in flight (background task). TaskList /
TaskOutput it. Not done: stay silent. Done: read the findings, confirm the single
posted review exists, delete this cron (CronDelete <self-id>), and continue the
babysit loop at step 4.
```

---

## coderabbit-ratelimit-retry (ONE-SHOT at TTL expiry) — reference: coderabbit.md

```
Load the babysit-pr skill and reference/coderabbit.md first, then follow it.
CodeRabbit was rate-limited on PR OWNER/REPO#N; the window ends about now. Post
'@coderabbitai review' via scripts/gh-pr.mjs comment. Then create the
coderabbit-after-retry one-shot cron 15 min from now and delete nothing else.
```

---

## coderabbit-after-retry (ONE-SHOT, retry + 15 min) — reference: coderabbit.md

```
Load the babysit-pr skill and reference/coderabbit.md first, then follow it.
Check whether a coderabbitai[bot] review landed on PR OWNER/REPO#N after the
retry comment <comment-id>. Yes → continue babysit step 4 (watch-bots handles it),
done with this chain. No → if under 3 cycles, create a fresh coderabbit-ratelimit-retry
one-shot 60 min out; else flag the user and stop the chain.
```

---

## plan-review-wait (recurring, every 2 min; delete after answer or 2 misses) — reference: coderabbit.md

```
Load the babysit-pr skill and reference/coderabbit.md first, then follow it.
Check PR OWNER/REPO#N for a coderabbitai reply to the resolve-plan comment
<comment-id>. Answered: act on it — revise the plan on objections, or proceed to
babysit step 6 (pr-resolve, ONE squash fix commit) on agreement. Second silent
fire: proceed anyway. Delete this cron after acting (CronDelete <self-id>).
```

---

## user-answer-wait (recurring, every 2 min; delete after answer or 3 misses) — reference: chat-handoff.md

```
Load the babysit-pr skill and reference/chat-handoff.md first, then follow it.
An ambiguity question waits on PR OWNER/REPO#N as comment <question-comment-id>
(tagged @<user>). Check for an answer by <user> (thread reply or newer comment).
On answer: quote it into the pending resolve work, act, delete this cron. Third
silent fire: proceed with the safest default, note the decision in the question
thread via scripts/gh-pr.mjs comment, delete this cron.
```

---

## resolve-round-restart (recurring, every 10 min, after a fix push) — reference: greptile.md

```
Load the babysit-pr skill and reference/greptile.md first, then follow it.
Fix commit <fix-sha> was pushed to PR OWNER/REPO#N; threads got 'Resolved in
<fix-sha>' replies; Greptile was retriggered. Resume the loop at step 4: watch
for fresh bot reviews of <fix-sha>, answer questions. Full round with zero new
findings → tell the user the PR looks mergeable and delete this cron. New valid
findings → next round from step 5.
```

---

## Mergeable gate (applies before ANY cron deletion at "zero new findings")

Before declaring the round quiet and deleting watch crons, check the LAST
REVIEWED SHA of every bot that has reviewed this PR, not just "no new comments":

- Greptile: re-read the ORIGINAL greptile_summary message (edited in place) —
  its "Last reviewed commit" must equal the current head SHA. Bot login is
  `greptile-apps[bot]`.
- CodeRabbit: newest coderabbitai[bot] review object / check run must cover
  head (trigger ack "Already reviewed the last commit" also counts). Silent
  clean re-reviews post nothing new — absence of new comments is NOT proof.

Mismatch (bot reviewed an older SHA than head) → trigger that bot
(`@greptile review` / `@coderabbitai review` via sidecar) and keep watching.
Match + no findings → report mergeable, delete crons.

---

## Notes

- CodeRabbit re-reviews on push automatically; Greptile needs `@greptile review` after every push. Rate-limited CodeRabbit needs the one-shot retry chain above.
- Bot review output updates IN PLACE: greptile rewrites its single summary comment; coderabbit's silent clean re-reviews post nothing. Only inline findings spawn new comments. Never gate on "a new message appeared".
- All GitHub writes inside cron fires go through scripts/gh-pr.mjs — AI flag/footer rules hold unattended.
- One-shot for known deadlines (TTLs, scheduled checks); recurring for open-ended watches.
