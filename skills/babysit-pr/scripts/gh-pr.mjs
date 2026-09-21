#!/usr/bin/env node
// gh-pr.mjs — babysit-pr sidecar for GitHub PR writes. Zero deps, wraps `gh`.
// Guarantees: every comment/reply/inline carries the "> Written by AI" flag,
// every PR body carries the AI-assistance footer, and edit-body preserves
// bot-managed (CodeRabbit auto-generated) body sections.
//
// Usage:
//   node gh-pr.mjs comment   <pr> --body-file <f>
//   node gh-pr.mjs reply     <pr> <comment-id> --body-file <f>
//   node gh-pr.mjs inline    <pr> --path <file> --line <n> --body-file <f>
//   node gh-pr.mjs edit-body <pr> --body-file <f>
//   node gh-pr.mjs create    <base> --title <t> --body-file <f>
//
// <pr> is owner/repo#n or a bare number (repo resolved from cwd via gh).

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const AI_FLAG = "> Written by AI";
const AI_FOOTER =
  "---\n\n_This PR description was generated with [AI assistance](https://raw.githubusercontent.com/tdhopper/dotfiles2.0/master/.claude/skills/creating-pull-requests/SKILL.md)._";
const CR_MARK = "auto-generated comment"; // CodeRabbit section marker
const CR_END = "<!-- end of auto-generated comment";

function gh(args, input) {
  return execFileSync("gh", args, {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "inherit"],
  }).trim();
}

function ghApi(path, method, fields) {
  const args = ["api", path];
  if (method) args.push("-X", method);
  for (const [k, v] of Object.entries(fields ?? {})) args.push("-f", `${k}=${v}`);
  return gh(args);
}

// Parse <pr> into { repoArgs, num }.
function parsePr(pr) {
  const m = pr.match(/^(?:(.+?)\/(.+?))?#?(\d+)$/);
  if (!m) throw new Error(`bad pr ref: ${pr}`);
  const repo = m[1] ? `${m[1]}/${m[2]}` : null;
  return { repo, num: m[3], repoArgs: repo ? ["--repo", repo] : [] };
}

function apiRepo(repo) {
  return repo ?? gh(["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"]);
}

function opt(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : null;
}

function withFlag(body) {
  return body.includes(AI_FLAG) ? body : `${body.trimEnd()}\n\n${AI_FLAG}\n`;
}

function withFooter(body) {
  return body.includes("generated with [AI assistance]") ? body : `${body.trimEnd()}\n\n${AI_FOOTER}\n`;
}

// Split a PR body into [user part, bot part]. Bot part = every CodeRabbit
// auto-generated block, kept verbatim at the tail.
function splitBotSections(body) {
  const lines = body.split("\n");
  const keep = [];
  const bot = [];
  let inBot = false;
  for (const line of lines) {
    if (!inBot && line.includes(CR_MARK)) inBot = true;
    (inBot ? bot : keep).push(line);
    if (inBot && line.startsWith(CR_END)) inBot = false;
  }
  return { user: keep.join("\n").trimEnd(), bot: bot.join("\n").trimEnd() };
}

const [cmd, prRef] = process.argv.slice(2);
const bodyFile = opt("--body-file");
const body = bodyFile ? readFileSync(bodyFile, "utf8") : "";

switch (cmd) {
  case "comment": {
    const { repo, num } = parsePr(prRef);
    ghApi(`repos/${apiRepo(repo)}/issues/${num}/comments`, "POST", { body: withFlag(body) });
    break;
  }
  case "reply": {
    const { repo, num } = parsePr(prRef);
    const commentId = process.argv[4];
    ghApi(`repos/${apiRepo(repo)}/pulls/${num}/comments/${commentId}/replies`, "POST", { body: withFlag(body) });
    break;
  }
  case "inline": {
    const { repo, num } = parsePr(prRef);
    const headSha = gh(["pr", "view", num, ...(repo ? ["--repo", repo] : []), "--json", "headRefOid", "-q", ".headRefOid"]);
    ghApi(`repos/${apiRepo(repo)}/pulls/${num}/comments`, "POST", {
      body: withFlag(body),
      commit_id: headSha,
      path: opt("--path") ?? "",
      line: opt("--line") ?? "",
      side: "RIGHT",
    });
    break;
  }
  case "edit-body": {
    const { repo, num, repoArgs } = parsePr(prRef);
    const current = gh(["pr", "view", num, ...repoArgs, "--json", "body", "-q", ".body"]);
    const { bot } = splitBotSections(current);
    let next = withFooter(body.trimEnd());
    if (bot) next = `${next.trimEnd()}\n\n${bot}\n`;
    gh(["pr", "edit", num, ...repoArgs, "--body-file", "-"], next);
    break;
  }
  case "create": {
    // prRef is the base branch here.
    const title = opt("--title") ?? "";
    gh(["pr", "create", "--draft", "--base", prRef, "--title", title, "--body-file", "-"], withFooter(body.trimEnd()));
    break;
  }
  default:
    console.error("unknown command; see header comment");
    process.exit(2);
}
