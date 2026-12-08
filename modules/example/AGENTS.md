# @hebilicious/nuxt-example

A Nuxt module. These rules travel with it into any monorepo; the repository's own `AGENTS.md` still applies.

## Layout

- `src/module.ts` is the module: options, defaults, and what it adds to the app, with `@nuxt/kit`. Nothing else runs at build time.
- `src/runtime/` is shipped to the consumer's app and compiled by the consumer's build. It imports from `#app` (the app) or from `h3` and `nitropack/runtime` (the server), never from `nuxt`, `@nuxt/kit` or the module itself.
- `src/runtime/server/` runs in Nitro and type-checks against its own `tsconfig.json`; the rest of `src/runtime` runs in the Vue app.
- Components use `<script setup vapor lang="ts">`. `addComponentsDir` gives them the `Example` prefix: `greeting.vue` is `<ExampleGreeting>`.
- `playground/` is a Nuxt app that loads the module from source, for `dev`. `test/fixtures/*` are Nuxt apps the tests boot. Neither is a workspace package: both resolve Nuxt from this package's own dependencies.

## Tasks

Run them through moon, never through package scripts: `moon run example:<task>`.

| Task | What it does |
| --- | --- |
| `prepare` | Generates `.nuxt` (types, `#app`, `#imports`) for the module and the playground; every other task depends on it |
| `dev` | Serves the playground |
| `typecheck` | vue-tsc over the module, its server runtime and the playground |
| `lint` / `format` / `format-check` | oxlint for TypeScript, vize for Vue |
| `test` | Boots each fixture and checks the module's behaviour against it |
| `build` | Builds `dist` with `@nuxt/module-builder` |

## Adding a feature

Each feature the module adds (an option, a composable, a component, a server route, a hook) gets a test in `test/` that boots a fixture and observes it the way a user would: rendered HTML through `$fetch('/')`, or a server route's response. Add a fixture under `test/fixtures/` only when the feature needs options the existing ones do not set.

- An option: add it to `ModuleOptions` with a doc comment and a default in `defaults`. A value the runtime reads goes through `runtimeConfig.public.example`, typed by the `PublicRuntimeConfig` augmentation in `src/module.ts`.
- A composable: a file in `src/runtime/composables/`; `addImportsDir` auto-imports its exports in the consumer's app.
- A component: a file in `src/runtime/components/`.
- A server route: a file in `src/runtime/server/api/`, registered with `addServerHandler` under `/api/example/`.

Resolve runtime files with `createResolver(import.meta.url)` and no extension: the build turns `.ts` into `.js`.

## Types

TypeScript here is 6 (`catalog:nuxt`), not the repository's 7: `@nuxt/module-builder`, mkdist and vue-tsc call the compiler API that TypeScript 7 does not export.
