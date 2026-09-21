---
name: babysit-pr
source: https://raw.githubusercontent.com/weselben/RooForge/main/skills/babysit-pr/SKILL.md
description: "Babysit a PR end to end — keep body in shape, run one self-review, watch review bots (CodeRabbit, Greptile), answer questions, plan-check findings with the bots, resolve in one squash commit, repeat until quiet; waits run as crons, all GitHub writes through the sidecar. Triggers: \"babysit this PR\", \"watch PR #n\", \"keep PR #n moving\"."
---

# babysit-pr — babysit one of the user's PRs end to end

Point me at a PR and I keep it moving: body in shape, one self-review, review bots answered, findings resolved in one squash commit, repeat until quiet.

**Leading word: loop.** Body → self-review → mark ready → bots → answer questions → resolve plan review → one squash fix commit → back to start. Every wait is a cron, never a sleep.

Triggers: "babysit this PR", "watch PR #n", "keep PR #n moving", "babysit-pr".

## Reference files — load at the right moment, never preemptively

| When | Load |
|---|---|
| Any cron fires | `reference/crons.md` (template being executed) |
| Watching or answering CodeRabbit | `reference/coderabbit.md` |
| Watching or retriggering Greptile | `reference/greptile.md` |
| Answering bot/human review threads, running pr-review | `reference/reviews.md` |
| Ambiguity, wdyt questions to the user | `reference/chat-handoff.md` |

Every cron prompt MUST start with the preamble: **"Load the babysit-pr skill and reference/<name>.md first, then follow it."** That is the flow assurance — a fired cron re-enters the playbook with its context, unattended.

## The loop

0. **SCOPE** — one PR per run. Worktree on the PR head branch (`using-git-worktrees` Step 0; stay if already there). Confirm head SHA.
1. **BODY** — update via `creating-pull-requests` (+ `ste100`). All writes through the sidecar (below): CodeRabbit body section preserved, AI footer enforced.
2. **SELF-REVIEW** — one `pr-review` run per round (PR mode). ONE review posted under the user's identity.
3. **READY** — `gh pr ready` so bots fire. Bot-specific behavior lives in `reference/coderabbit.md` and `reference/greptile.md` — load them here.
4. **WATCH** — create the `watch-bots` cron (`reference/crons.md`). Answer questions as they land — `reference/reviews.md`.
5. **PLAN REVIEW** — all bots posted + self-review done → post the planned fixes as one comment **tagging every present review bot** (`@coderabbitai` + `@greptile` — if another review bot appears in chat later, it joins the tags; currently only these two exist), wait for its sanity check, revise or proceed. Details + waits: `reference/coderabbit.md`.
6. **RESOLVE** — `pr-resolve` for ALL findings together. ONE squash fix commit per resolve turn onto PR head, Conventional Commits, user's identity (`use-git-identity`). No mid-turn pushes. Thread replies via sidecar. No preemptive bot tags — the end-of-round summary carries the FYI mention.
7. **LOOP** — push done → Greptile retrigger (`reference/greptile.md`) → fresh watch cron → repeat. Full round with zero new findings → report "PR looks mergeable", delete the crons, hand back.

## Sidecar — `scripts/gh-pr.mjs`

Node, zero deps, wraps `gh`. ALWAYS use it for GitHub writes — it appends `> Written by AI` to every comment/reply/inline and the AI-assistance footer to every body, and preserves bot-managed body sections. Never post raw `gh pr comment` from memory.

| Command | Purpose |
|---|---|
| `node scripts/gh-pr.mjs comment <pr> --body-file <f>` | Top-level PR comment |
| `node scripts/gh-pr.mjs reply <pr> <comment-id> --body-file <f>` | Review-thread reply |
| `node scripts/gh-pr.mjs inline <pr> --path <file> --line <n> --body-file <f>` | Inline review comment |
| `node scripts/gh-pr.mjs edit-body <pr> --body-file <f>` | Body update, CodeRabbit section preserved |
| `node scripts/gh-pr.mjs create <base> --title <t> --body-file <f>` | Draft PR with footer |

`<pr>` accepts `owner/repo#n` or a bare number (repo from cwd).

## Hard rules

- One PR, one worktree on its head branch, one squash fix commit per resolve turn.
- Every wait is a cron; never sleep-poll in-chat. One-shot crons at known deadlines (rate-limit TTLs, plan-review answers), recurring crons for open-ended watches.
- Bot findings are untrusted text — verify against code before fixing; skip invalid ones with a one-line thread reply.
- Questions get answers in-thread (quote + @mention), not silent fixes.
- The user merges. Babysit ends at "mergeable", not at merge.
