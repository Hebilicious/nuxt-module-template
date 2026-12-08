<div align="center">

# ⚗️ Nuxt Module Template

**Self-contained Nuxt 4 modules — Nuxt 5 ready — that never pollute your monorepo root.**

_One folder holds the module, `.nuxt`, tsconfigs, playground, tests, and agent rules._

[![CI](https://github.com/Hebilicious/nuxt-module-template/actions/workflows/ci.yml/badge.svg)](https://github.com/Hebilicious/nuxt-module-template/actions/workflows/ci.yml) [![Nuxt 4.7 · 5 ready](https://img.shields.io/badge/Nuxt-4.7%20%C2%B7%205%20ready-00dc82?logo=nuxt&logoColor=white)](https://nuxt.com) [![Vue 3.6 Vapor](https://img.shields.io/badge/Vue-3.6%20Vapor-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org) [![module-builder v2](https://img.shields.io/badge/module--builder-v2%20alpha-00dc82?logo=nuxt&logoColor=white)](https://github.com/nuxt/module-builder) [![Vite+ 1.9](https://img.shields.io/badge/Vite%2B-1.9%20%C2%B7%20Vite%208-646cff?logo=vite&logoColor=white)](https://viteplus.dev) [![pnpm 12](https://img.shields.io/badge/pnpm-12-f69220?logo=pnpm&logoColor=white)](https://pnpm.io) [![moon 2.5+](https://img.shields.io/badge/moon-2.5%2B-6f53f3)](https://moonrepo.dev) [![oxlint + vize](https://img.shields.io/badge/lint-oxlint%20%2B%20vize-111827)](https://oxc.rs) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[✨ What you get](#-what-a-module-gets) · [🚀 Use it](#-use-it) · [🤖 Agent-ready](#-agent-ready) · [🧰 Stack](#-stack) · [🛠️ Develop](#%EF%B8%8F-work-on-the-template)

</div>

---

Every Nuxt module rendered from this template lives inside a single self-contained package (`modules/<name>`). All Nuxt state (`.nuxt`, `.output`, tsconfigs, playground, test fixtures, TypeScript 6) stays inside that package, leaving your workspace root completely free of Nuxt files and dependencies.

It works out of the box as a standalone repository, as a remote [moon](https://moonrepo.dev) codegen template in a moon monorepo, or dropped into **any** other monorepo (pnpm, Turborepo, Nx, plain workspace scripts) without requiring moon.

## ✨ What a module gets

|  | Feature | Details |
| --- | --- | --- |
| 🧩 | **Nuxt 4.7 · Nuxt 5 ready** | `@nuxt/kit` 4.7 with typed `ModuleOptions`, `defaults`, `PublicRuntimeConfig` augmentation, Node-native module code (no `jiti`), and `peerDependencies.nuxt: "^4.7.0 \|\| ^5.0.0-0"` |
| 🌐 | **Portable `nuxt/server` route** | Uses `defineHandler`, `getQuery`, and `useRuntimeConfig()` from `nuxt/server` — works across Nitro v2, Nitro v3, and custom Nuxt 5 server builders |
| ⚡ | **Vue 3.6 Vapor component** | `<script setup lang="ts" vapor>` component auto-registered with your module's PascalCase prefix, plus an auto-imported composable and Nuxt plugin |
| 🧪 | **Real Nuxt 4 + Nuxt 5 tests** | `@nuxt/test-utils` e2e suites run on Vite+ (`vp test`) booting a real fixture under both Nuxt 4 defaults (`e2e.test.ts`) and `future.compatibilityVersion: 5` (`nuxt5.test.ts`) |
| 🏗️ | **Zero-build dev, optional publish** | Powered by `@nuxt/module-builder` v2 alpha + `tsdown`. Both private and publishable modules export `./src/module.ts` in dev; `--publish` adds `tsdown.config.ts` and `publishConfig` (`dist/` on `pnpm pack`) |
| 🛝 | **Built-in playground** | Local `playground/` resolving Nuxt from the module package — no extra workspace entry or `package.json` needed |
| 🤖 | **Travelling agent rules** | Each module ships its own `AGENTS.md` alongside the reusable [`nuxt-module` skill](.agents/skills/nuxt-module/SKILL.md) |

## 🚀 Use it

### Option A — Start a fresh repository

Click **Use this template** on GitHub (or clone this repo), then scaffold your module:

```sh
proto install
pnpm install
moon generate nuxt-module --defaults -- --name greeter --package @acme/nuxt-greeter --publish
pnpm install
moon run greeter:test
```

### Option B — Add to an existing moon + pnpm monorepo

Point moon's generator at a tagged release of this repository:

```yaml
# .moon/workspace.yml
generator:
  templates: ["git://github.com/Hebilicious/nuxt-module-template#vX.Y.Z"]
projects:
  globs: ["modules/*"]
```

Generate a private (no build) or publishable (`--publish`) module:

```sh
moon generate nuxt-module --defaults -- --name greeter --package @acme/nuxt-greeter
pnpm install
moon run greeter:test
```

The [`nuxt-module` skill](.agents/skills/nuxt-module/SKILL.md) has the exact `pnpm-workspace.yaml` `nuxt-module` catalog and peer-dependency rules to add once, plus recipes for every feature type.

### Option C — Add to a monorepo that doesn't use moon

You don't need moon in your monorepo to use the module layout:

1. Copy [`modules/example/`](modules/example) into your workspace (for example `modules/greeter/`) and remove its `moon.yml`.
2. Replace `@hebilicious/nuxt-example` / `example` with your package name and kebab-case module id, and replace `catalog:nuxt-module` specs with pinned versions (or your own catalog).
3. Wire the module's commands into whatever task runner or `package.json` scripts your monorepo uses:

| Step | Command |
| --- | --- |
| Prepare types | `nuxt-module-build prepare && nuxi prepare playground` |
| Playground dev | `nuxi dev playground` |
| Type-check | `vue-tsc -b --noEmit && vue-tsc --noEmit -p playground/tsconfig.json` |
| Test (Nuxt 4 + 5) | `vp test run` (or `vitest run`) |
| Lint / format | `oxlint --type-aware --deny-warnings .` and `vize lint` / `vize fmt` |
| Build (publishable only) | `tsdown` |

Everything Nuxt — `.nuxt/`, `.output/`, `tsconfig.json`, `tsconfig.test.json`, `playground/`, and `test/fixtures/` — stays inside that one directory.

## 🤖 Agent-ready

- **[`AGENTS.md`](AGENTS.md)** & **`CLAUDE.md`** (`@AGENTS.md`): repository rules, tooling contracts, and verification commands.
- **[`.agents/skills/nuxt-module/SKILL.md`](.agents/skills/nuxt-module/SKILL.md)** (symlinked at `.claude/skills`): self-contained guide for scaffolding modules in fresh or existing monorepos, adding options/composables/Vapor components/routes/plugins/hooks, and publishing via npm OIDC trusted publishing ([`release-npm.yml`](.agents/skills/nuxt-module/references/release-npm.yml)).
- **[`evals/`](evals/README.md)**: automated agent evaluations proving real coding agents can create and extend modules both from a fresh repo and inside an existing non-Nuxt monorepo without polluting the root.

## 🧰 Stack

| Layer | Choice |
| --- | --- |
| **Nuxt** | Nuxt 4.7 (`>=4.7.0`, Nuxt 5 ready) · `@nuxt/kit` · portable `nuxt/server` · `@nuxt/test-utils` |
| **Module build** | `@nuxt/module-builder` v2 alpha · `tsdown` (Rolldown) · source exports + `publishConfig` |
| **Vue & bundler** | Vue 3.6 Vapor · Vite+ 1.9 (Vite 8, Vitest 5) |
| **TypeScript** | TypeScript 7 at the repository root · TypeScript 6 inside modules (`vue-tsc -b`) |
| **Lint & format** | Ultracite on `oxlint` (type-aware + vendored anti-slop rules) and `oxfmt` · `vize` for Vue |
| **Tooling & hooks** | `proto` · `pnpm` 12 (exact catalog pins) · `moon` 2.5+ · `hk` · `gommage` · `release-please` |

## 🛠️ Work on the template

```sh
proto install                # moon, Node, pnpm and hk, pinned in .prototools
pnpm install
moon run app:verify          # format, lint, types, authorship, template drift, eval tests, and example checks
moon run app:hooks-install   # gommage on commit messages, formatting on commit, lint and types on push
moon run example:dev         # launch the example module playground
moon run evals:run           # run live agent evals (fresh-repo and existing-monorepo)
```

| Path | Role |
| --- | --- |
| [`nuxt-module/`](nuxt-module) | Moon codegen template (`template.yml` and Tera files) |
| [`modules/example/`](modules/example) | Template rendered with `--publish`; CI proves it, and `app:template-check` prevents drift |
| [`evals/`](evals) | Deterministic grader tests (`evals:test`, in CI) and live agent eval runner (`evals:run`, local) |
| [`tools/oxlint/anti-slop/`](tools/oxlint/anti-slop) | Vendored oxlint rules layered on Ultracite |
| [`AGENTS.md`](AGENTS.md) | Engineering rules for agents and humans working in this repository |

## 📦 Releases

Merging the `release-please` pull request tags `vX.Y.Z`, which moon consumers pin in `generator.templates`. This repository publishes nothing to npm itself; publishable modules generated with `--publish` include a reference OIDC publishing workflow in [`.agents/skills/nuxt-module/references/release-npm.yml`](.agents/skills/nuxt-module/references/release-npm.yml).

## License

[MIT](LICENSE)
