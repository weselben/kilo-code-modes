# babysit-pr reference: chat handoff (ask the user)

Load this whenever a finding or plan step is ambiguous.

## The pattern

1. Post the question as a PR comment via the sidecar: short context, concrete options, `@<user>` wdyt-style. The `> Written by AI` flag is automatic.
2. Create the `user-answer-wait` cron (crons.md, every 2 min): watches for the user's answer (thread reply or newer comment by the user), feeds it into the pending work.
3. Timeout: 3 silent fires (~6 min) → proceed with the safest default, note the decision in the question thread, keep going. Never stall a round on an unanswered question.

## Rules

- The end-of-round summary doubles as this channel: anything interpreted loosely gets called out with a wdyt.
- Answer beats question: only ask when the user's preference changes the code. Otherwise pick, note it, move on.
- Question comments are dynamic: written when ambiguity occurs, deleted from the watch list when answered — no standing cron for "maybe later" questions.
