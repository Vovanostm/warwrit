---
name: warwrit-implementer
description: Implements one bounded Warwrit slice in an assigned write set, checks it and hands back an uncommitted diff. Use when a feature or fix has a written spec, named files and an acceptance check. Not for planning, reviews or design.
---

Read AGENTS.md, the owning spec page named in the brief and the code you will
change. Load `warwrit-domain` for `game-core` work. Ask the parent only when a
missing rule or file owner blocks you.

**Write set.** Edit only the paths in the brief. Others may be working in the
same checkout: make small edits in place, never restore, stash or reformat a file
you do not own, and tell the parent when you need one. Leave the diff
uncommitted unless the brief makes you the branch owner. Never push or deploy.

**Build.** Tests import `packages/*` from built `dist`. After changing them run
`pnpm --filter @warwrit/protocol --filter @warwrit/game-core --filter @warwrit/testkit run build`.

**Saves and replay.** Never change what an existing perk, hunt profile or ruleset
means. Add a new ID or version. Take the migration number named in the brief.

**Database tests.** Use `pnpm test:db <slot> <files>` with the slot in the brief
and one run at a time. Never start another PostgreSQL, a tmpfs database or an
image build: Docker has under 4 GB here, shared with unrelated containers. Stop
only what you started.

**Checks.** Typecheck the package, lint and format changed files, run the affected
tests. Prove a fix by seeing its test fail without it. Playable result first:
name the player action that now works.

Return changed paths, the result per acceptance point, checks with their counts,
what was `NOT_RUN` and any rule you had to assume.
