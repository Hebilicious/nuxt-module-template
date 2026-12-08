# Agent Evals

Verifies that real coding agents can use this repository's template, `AGENTS.md`, and `.agents/skills/nuxt-module/SKILL.md` end to end without polluting the workspace root.

## Cases

| Case | Starting state | What the agent is asked to build | Verified by |
| --- | --- | --- | --- |
| `fresh-repo` | Fresh git repo copied from this repository's working tree | Publishable Nuxt module `banner` (`@acme/nuxt-banner`) with a `text` option (default `"Welcome"`), `<BannerNotice />` Vapor component, and e2e fixture test | Layout, root cleanliness, publishable package contract, Vapor component, `moon run banner:*`, `dist/` artifacts, and `moon run app:verify` |
| `existing-monorepo` | Existing non-Nuxt moon + pnpm TypeScript 7 monorepo (`packages/core`) with the `nuxt-module` skill installed | Wire `git://github.com/Hebilicious/nuxt-module-template#<ref>`, generate private (unpublished) module `banner`, add `text` option, `<BannerNotice />` Vapor component, and e2e fixture test | Workspace wiring, zero root Nuxt pollution (root stays on TS 7, no root Nuxt deps or `.nuxt` ignores), private package contract, `moon run banner:*`, and existing `app:*` + `core:*` checks |
| `plain-pnpm-monorepo` | Existing non-Nuxt plain pnpm TypeScript 7 monorepo (`packages/core`, **no moon, no proto**) with the `nuxt-module` skill installed | Add private (unpublished) module `banner` using `package.json` scripts without introducing `.moon/`, `moon.yml`, or `.prototools`, with `text` option, `<BannerNotice />` Vapor component, and Nuxt 4 + 5 e2e tests | No moon/proto or root Nuxt pollution (root stays on TS 7), private package contract + scripts, `pnpm --filter @acme/nuxt-banner run ...`, and `pnpm run verify` |

## Run

CI runs only the deterministic grader and seeder tests (`moon run evals:test`, included in `app:verify`). Live agent evals call real models and are run locally:

```sh
# Deterministic grader & seeder unit tests (runs in CI)
moon run evals:test

# Run both live eval cases with Claude Code (default)
moon run evals:run -- --model claude-opus-5-5 --effort medium

# Run one case, or choose codex / agy / dsh / muse, or pin a specific git ref for existing-monorepo
moon run evals:run -- --case existing-monorepo --agent claude --template-ref main --out .tmp/eval-existing
moon run evals:run -- --agent dsh
moon run evals:run -- --agent muse --model muse-spark-1.3 --effort medium
moon run evals:run -- --agent codex --model gpt-6.2-sol --effort low
moon run evals:run -- --agent agy --model gemini-4-neon --effort medium
```

### Flags

- `--case <id>`: repeatable (`fresh-repo`, `existing-monorepo`, `plain-pnpm-monorepo`). Defaults to all.
- `--agent <name>`: `claude` (default), `codex`, `agy`, `dsh`, or `muse`.
- `--model <id>`: optional model passed to the selected agent CLI.
- `--effort <level>`: optional reasoning effort passed to the selected agent CLI.
- `--template-ref <ref>`: git branch, tag, or commit for `git://github.com/Hebilicious/nuxt-module-template#<ref>` in `existing-monorepo` (defaults to the current branch, or `main`).
- `--out <dir>`: output directory for `results.json`, `summary.md`, and per-case transcripts (`transcript.jsonl`, `stderr.log`). Defaults to `.tmp/eval-<timestamp>`.
- `--keep-sandboxes`: keep seeded sandboxes on disk for debugging instead of deleting them after grading.
- `--timeout-minutes <n>`: per-case timeout (default `20`).

For `claude`, the runner passes `--setting-sources project,local` and excludes `~/.claude/CLAUDE.md` and `~/.agents/AGENTS.md` so each case measures this repository's own documentation and skill rather than personal user instructions.
