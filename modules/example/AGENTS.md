# @hebilicious/nuxt-example

A Nuxt module. These rules travel with it into any monorepo; the repository's own `AGENTS.md` still applies.

## Layout

- `src/module.ts` is the module: options, defaults, and what it adds to the app, with `@nuxt/kit`. Nothing else runs at build time. Module code loads directly with Node (as in Nuxt 5, without `jiti`), so stick to Node-erasable TypeScript and explicit `.ts` extensions on relative imports.
- `src/runtime/` is shipped to the consumer's app and compiled by the consumer's build. It imports from `#app` (the app) or `nuxt/server` (portable server helpers across Nitro v2, Nitro v3, and Nuxt 5 server builders), never from `nuxt`, `@nuxt/kit` or the module itself. Use `addServerHandler({ handler: { nuxt, nitro2, nitro3 } })` only when a handler needs runtime-specific Nitro APIs.
- `src/runtime/server/` runs on the server and type-checks against `.nuxt/tsconfig.server.json` (via project references in `tsconfig.json`); the rest of `src/runtime` runs in the Vue app.
- Under Nuxt 5 (`future.compatibilityVersion: 5`), Vite 8's Environment API builds client and server concurrently — custom Vite plugins or build hooks must not assume client finishes before server.
- Components use `<script setup lang="ts" vapor>`. `addComponentsDir` gives them the `Example` prefix: `greeting.vue` is `<ExampleGreeting>`.
- `playground/` is a Nuxt app that loads the module from source, for `dev`. `test/fixtures/*` are Nuxt apps the tests boot. Neither is a workspace package: both resolve Nuxt from this package's own dependencies.

## Tasks

Run them through moon, never through package scripts: `moon run example:<task>`.

| Task | What it does |
| --- | --- |
| `prepare` | Generates `.nuxt` (types, `#app`, `#imports`, and `.nuxt/module-builder/types.d.mts`) for the module and the playground; every other task depends on it |
| `dev` | Serves the playground |
| `typecheck` | `vue-tsc -b` over the module, app/server runtimes, tests, and playground |
| `lint` / `format` / `format-check` | oxlint for TypeScript, vize for Vue |
| `test` | Boots each fixture under both Nuxt 4 and Nuxt 5 compatibility mode and checks the module's behaviour |
| `build` | Builds `dist` with `tsdown` and `@nuxt/module-builder` v2 (`publishConfig` rewrites `exports`/`main` on publish) |

## Adding a feature

Each feature the module adds (an option, a composable, a component, a server route, a hook) gets a test in `test/` that boots a fixture and observes it the way a user would: rendered HTML through `$fetch('/')`, or a server route's response. Add a fixture under `test/fixtures/` only when the feature needs options the existing ones do not set.

- An option: add it to `ModuleOptions` with a doc comment and a default in `defaults`. A value the runtime reads goes through `runtimeConfig.public.example`, typed by the `PublicRuntimeConfig` augmentation in `src/module.ts`.
- A composable: a file in `src/runtime/composables/`; `addImportsDir` auto-imports its exports in the consumer's app.
- A component: a file in `src/runtime/components/`.
- A server route: a file in `src/runtime/server/api/` importing from `nuxt/server`, registered with `addServerHandler({ route: "/api/example/...", handler: { nuxt: resolve(...) } })`.

In development, `exports` points at `src/module.ts` and `.nuxt/module-builder/types.d.mts`; `publishConfig` rewrites both to `dist` when pnpm packs or publishes. Resolve runtime files with `createResolver(import.meta.url)` and no extension: `tsdown` turns `.ts` into `.js`.

## Types

TypeScript here is 6 (`catalog:nuxt-module`), not the repository's 7: `@nuxt/module-builder` v2 alpha and `vue-tsc` currently require TypeScript 6.
