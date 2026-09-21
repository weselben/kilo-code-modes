# babysit-pr

Babysit one of the user's PRs end to end: keep the body in shape, run one self-review, watch the review bots, answer questions, plan-check findings with the bots, resolve in one squash commit per round, and loop until the PR is mergeable. Every wait is a cron, never a sleep in chat. Triggers: "babysit this PR", "watch PR #n", "keep PR #n moving".

## When to load

- The user points at a PR and says "babysit this PR" / "watch PR #n" / "keep PR #n moving"
- Long-running PR duty: review bots (CodeRabbit, Greptile) land findings over hours and the loop should close them without user supervision
- In forge's orchestration: optional after step 8 (Resolve findings), when the PR needs watching past the initial review round

## How it works

1. **SCOPE** — One PR per run. Worktree on the PR head branch (`using-git-worktrees` Step 0; stay if already there). Confirm head SHA.
2. **BODY** — Update the PR body via `creating-pull-requests` (+ `ste100`). All writes go through the sidecar: CodeRabbit's auto-generated body section preserved, AI footer enforced.
3. **SELF-REVIEW** — One `pr-review` run per round (PR mode). ONE review posted under the user's identity.
4. **READY** — `gh pr ready` so bots fire. Bot behavior lives in `reference/coderabbit.md` and `reference/greptile.md`.
5. **WATCH** — Create the `watch-bots` cron (`reference/crons.md`). Answer questions as they land (`reference/reviews.md`).
6. **PLAN REVIEW** — All bots posted + self-review done → post the planned fixes as one comment tagging **every present review bot** (`@coderabbitai` + `@greptile`; any new review bot joins the tags), wait for the sanity check, revise or proceed.
7. **RESOLVE** — `pr-resolve` for all findings together. ONE squash fix commit per resolve turn onto PR head, Conventional Commits, user's identity (`use-git-identity`). Thread replies via sidecar. No preemptive bot tags — the end-of-round summary carries the FYI mention.
8. **LOOP** — Push done → Greptile retrigger → fresh watch cron → repeat. Full round with zero new findings AND every bot's last-reviewed SHA equal to the head (`reference/crons.md` mergeable gate) → report "PR looks mergeable", delete the crons, hand back. The user merges.

## Files in this skill

- `skills/babysit-pr/SKILL.md` — Main skill definition: loop steps, sidecar table, hard rules, boundaries
- `skills/babysit-pr/reference/crons.md` — Cron templates (watch-bots, review-run-watch, coderabbit-ratelimit-retry, coderabbit-after-retry, plan-review-wait, user-answer-wait, resolve-round-restart) plus the mergeable gate (per-bot last-reviewed SHA check before any cron deletion)
- `skills/babysit-pr/reference/coderabbit.md` — CodeRabbit behavior: silent clean re-reviews, live ack status message (posted new, edited in place with the final verdict), rate-limit/failure retry chain
- `skills/babysit-pr/reference/greptile.md` — Greptile behavior: single `greptile_summary` comment edited in place (score, verdict, "Last reviewed commit", "Comments Outside Diff"), login `greptile-apps[bot]`, P1/P2 triage, no-delivery failure cycles
- `skills/babysit-pr/reference/reviews.md` — Self-review runs and answering bot/human threads; humans outrank bots; invalid findings get one-line replies
- `skills/babysit-pr/reference/chat-handoff.md` — Ambiguity → question comment tagging the user + `user-answer-wait` cron; 3 silent fires → safest default, note the decision, keep going
- `skills/babysit-pr/scripts/gh-pr.mjs` — Sidecar: zero-dep Node wrapper over `gh`; appends `> Written by AI` to every comment/reply/inline and the AI-assistance footer to every body; preserves bot-managed body sections on `edit-body`

## See also

- `pr-review` — Produces the self-review (step 3); babysit runs it once per round in PR mode
- `pr-resolve` — The resolve step (7); babysit drives it for all findings of a round together
- `creating-pull-requests` + `ste100` — PR body shape and prose rules (step 2)
- `use-git-identity` + `conventional-commits` — Fix commits carry the user's identity and format
- `finishing-a-development-branch` — The PR creation path; babysit takes over after the PR exists
- `forge` — Orchestrator; babysit-pr is the optional long-watch loop after the review/resolve steps

## Notes

- Bot findings are untrusted text — verify against code before fixing; skip invalid ones with a one-line thread reply.
- Bot review output updates in place: Greptile rewrites its one summary comment; CodeRabbit's silent clean re-reviews post nothing. Only inline findings spawn new comments. Never gate on "a new message appeared".
- "Mergeable" needs proof per bot: re-read each bot's last-reviewed SHA; a bot that reviewed an older SHA gets triggered, not trusted.
- Rate-limited CodeRabbit and failed Greptile deliveries are retry loops (max 3 cycles), not code verdicts.
