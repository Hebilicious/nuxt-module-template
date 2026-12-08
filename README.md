# ⚗️ Nuxt Module Template

[![CI](https://github.com/Hebilicious/nuxt-module-template/actions/workflows/ci.yml/badge.svg)](https://github.com/Hebilicious/nuxt-module-template/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A [moon](https://moonrepo.dev) code generation template for **Nuxt 4 modules (Nuxt 5 ready)**. Each module it renders is a single moon project that holds everything Nuxt: the module, its generated `.nuxt`, its tsconfigs, a playground, fixture tests and its own tasks. The workspace root only lists the project, so the template works just as well inside a monorepo you already have as it does in this one.

## What a module gets

- 🧩 `src/module.ts` on `@nuxt/kit` 4.7, ready for Nuxt 5 (`nuxt/server`, `compatibilityVersion: 5` tests, Node-native module code)
- ⚡ A Vue Vapor component, an auto-imported composable, a plugin and a portable `nuxt/server` route, each one proven by tests
- 🧪 Tests that boot a real Nuxt app from `test/fixtures` with `@nuxt/test-utils` under both Nuxt 4 and Nuxt 5 compatibility mode, run by Vite+ (`vp test`)
- 🛝 A playground for `nuxi dev`
- 🏗️ Optional publishing: `--publish` adds a `tsdown` + `@nuxt/module-builder` v2 build with `publishConfig` (`exports` still points at source in development so monorepo apps load it with no build step).
- 🌙 moon tasks: `prepare`, `dev`, `typecheck` (`vue-tsc -b`), `lint` (oxlint + vize), `format`, `test`, `build`
- 🤖 Its own `AGENTS.md`, which goes wherever the module goes

## Use it in your monorepo

Point moon at a release of this repository and generate:

```yaml
# .moon/workspace.yml
generator:
  templates: ["git://github.com/Hebilicious/nuxt-module-template#vX.Y.Z"]
projects:
  globs: ["modules/*"]
```

```sh
moon generate nuxt-module --defaults -- --name greeter --package @acme/nuxt-greeter
pnpm install
moon run greeter:test
```

The [`nuxt-module` skill](.agents/skills/nuxt-module/SKILL.md) lists the one-time setup (the `nuxt` pnpm catalog and its overrides) and the recipe for each kind of feature. Agents can follow it as written.

## Work on the template

```sh
proto install                # moon, Node, pnpm and hk, pinned in .prototools
pnpm install
moon run app:verify          # every check: format, lint, types, authorship, template drift, and the example's tasks
moon run app:hooks-install   # gommage on commit messages, formatting on commit, lint and types on push
moon run example:dev         # the playground
```

| Path | Role |
| --- | --- |
| `nuxt-module/` | The template (`template.yml` and Tera files) |
| `modules/example` | The template rendered with `--publish`; CI proves it, and `app:template-check` keeps it identical to a fresh render |
| `tools/oxlint/anti-slop` | Vendored oxlint rules on top of Ultracite |
| `evals/` | Agent evals proving fresh-repo and existing-monorepo module creation (`moon run evals:test` in CI, `moon run evals:run` locally) |
| `AGENTS.md` | Rules for agents and humans working here |

## Stack

moon 2.6 and proto · pnpm 12 with exact pins in catalogs · Nuxt 4.7 (Nuxt 5 ready) · `@nuxt/module-builder` v2 alpha + `tsdown` · Vue 3.6 Vapor · Vite+ 1.9 (Vite 8, Vitest 5) · TypeScript 7 for the repository, 6 inside modules · Ultracite on oxlint and oxfmt · vize · hk and gommage · release-please

## Releases

Merging the release-please pull request tags `vX.Y.Z`, and that tag is what consumers pin. This repository publishes nothing to npm.

## License

MIT
