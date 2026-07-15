---
description: Review the working tree and create a conventional commit
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Read, Grep
---

Create a commit for the current work.

## Context

- Status: !`git status --short`
- Staged: !`git diff --staged --stat`
- Unstaged: !`git diff --stat`
- Recent style: !`git log --oneline -5`

## Steps

1. If nothing is staged, stage the files that belong to the current piece of work — not a blanket
   `git add -A`. Leave unrelated changes unstaged and say so.
2. Review the staged diff before committing. Stop and ask if you see:
   - anything that looks like a secret (keys, tokens, connection strings with passwords, .env content)
   - files unrelated to the change being described
   - generated output that shouldn't be committed
3. If the diff mixes two logical changes (e.g. a refactor and a fix), propose splitting into two
   commits and ask before proceeding.
4. Write the message in this repo's style: conventional commit (`feat:` / `fix:` / `refactor:` /
   `chore:`), one clear sentence explaining WHY, not what — the diff already shows what.
5. Commit. Do not push — pre-push runs the full typecheck/build hooks and the user decides when
   to pay that cost.
