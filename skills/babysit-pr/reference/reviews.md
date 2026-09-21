# babysit-pr reference: reviews (pr-review runs, bot + human threads)

Load this when running the self-review or answering review threads.

## Self-review (babysit step 2)

- Run `pr-review` in PR mode once per round: worktree on PR head, hard-rule validation, review loop, ONE posted review under the user's identity.
- The loop runs long — start it backgrounded and cover it with the `review-run-watch` cron (crons.md), never block the chat on it.

## Answering threads (bots and humans)

- Quote the original line, answer under it, @mention the author. Always via the sidecar (`reply`), so the AI flag is attached.
- Bot questions: answer when answerable; ambiguity goes to the user — `reference/chat-handoff.md`.
- Human review comments: same treatment, addressed to the human. Humans outrank bots; a human objection pauses the resolve round until answered.
- Vague model output (bot finding unclear): ask the bot to clarify in-thread AND, if it blocks a design decision, hand to the user via chat-handoff.

## Triaging into a resolve round

- Group findings by file/concern before `pr-resolve` — one resolver per group, one squash commit for the whole round.
- Invalid findings: one-line thread reply ("not valid because …"), never code.
- Out-of-scope: thread reply explaining why, no commit.
