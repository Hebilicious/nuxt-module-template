---
name: nuxt-module
description: Create a Nuxt module as a moon project with the nuxt-module template, in this repository or in another moon + pnpm monorepo, and add options, composables, Vapor components, server routes and hooks to it with a test for each. Use when asked to scaffold, generate, extend, test or publish a Nuxt module.
---

# Nuxt modules from the nuxt-module template

The template is `nuxt-module/` in `github.com/Hebilicious/nuxt-module-template`. It renders one moon project that holds everything Nuxt: the module, its `.nuxt`, its tsconfigs, a playground, fixture tests and its moon tasks. The workspace root only lists the project.

## Generate a module

```sh
moon generate nuxt-module --defaults -- --name greeter --package @acme/nuxt-greeter --description "Greets people."
# add --publish for a module you publish to npm (it gets a build task and exports dist)
pnpm install
moon run greeter:test
```

- `name` is kebab-case: the moon project id, the folder (`modules/<name>`), the route prefix (`/api/<name>/`), the component prefix (PascalCase) and the config key (camelCase).
- Without `--publish`, the package is `private`, exports `./src/module.ts`, and has no build. An app in the same monorepo depends on it with `workspace:*` and lists it in `modules`; Nuxt loads it from source. That app's build task must depend on `<name>:prepare`, because the consumer's build reads the module's `tsconfig.json`, which extends the generated `.nuxt/tsconfig.json`.
- Pass `--to <dir>` (relative: moon reads even an absolute path as relative) to put it somewhere other than `modules/<name>`.

## Use the template in another monorepo

The repository must use moon 2.5+ and pnpm. Add, once:

1. `.moon/workspace.yml`, the template location (pin a release tag) and the projects glob:
   ```yaml
   generator:
     templates: ["git://github.com/Hebilicious/nuxt-module-template#vX.Y.Z"]
   projects:
     globs: ["modules/*"]
   ```
2. `pnpm-workspace.yaml`: add `modules/*` to `packages`, plus `catalogs.nuxt-module`, `allowBuilds`, and `peerDependencyRules` (no global `overrides`, so sibling packages keep their own `vue` / `vite` / `vitest` versions). Query every version directly from the npm registry (`npm view <pkg> version`; use `npm view @nuxt/module-builder@alpha version` for v2, `npm view typescript@6 version` because `@nuxt/module-builder` v2 and `vue-tsc` currently require TS 6, `npm view vue@rc version` for Vue 3.6 Vapor, and match `vite` / `vitest` in `catalogs.nuxt-module` to the versions bundled by `vite-plus` so `@nuxt/test-utils` and `vp test` share one Vitest instance):
   ```yaml
   packages:
     - "modules/*"

   catalogs:
     nuxt-module:
       "@nuxt/devtools": <latest>
       "@nuxt/kit": <latest>
       "@nuxt/module-builder": <latest-2.x-alpha>
       "@nuxt/schema": <latest>
       "@nuxt/test-utils": <latest>
       "@vue/test-utils": <latest>
       happy-dom: <latest>
       nuxt: <latest>
       tsdown: <latest>
       typescript: <latest-6.x>
       vite: "npm:@voidzero-dev/vite-plus-core@<vite-plus-core-version>"
       vite-plus: <latest>
       vitest: <vite-plus-vitest-version>
       vize: <latest>
       vue: <latest-3.6-rc-or-stable>
       vue-tsc: <latest>

   allowBuilds:
     esbuild: true

   peerDependencyRules:
     allowedVersions:
       "vite-plugin-vue-devtools>@vitejs/devtools": "0.8"
       "@voidzero-dev/vite-plus-core>vue-tsc": "3.4"
   ```
   If pnpm's minimum-release-age policy flags a freshly published `vize` or `@nuxt/module-builder` release, add its entries to `minimumReleaseAgeExclude`.
3. The module's `lint` task runs `oxlint --type-aware` and `vize lint`, and its `format` tasks run `vize`. Both need to be installed in the repository; `oxlint` reads the nearest `oxlint.config.ts`. If the repository formats or lints from the root, leave `**/*.vue` to `vize` in `oxfmt.config.ts` (and exclude `modules/**` from any TypeScript 7 root `oxlint --type-aware` task).

The module brings its own `.gitignore` (`.nuxt`, `.output`, `.data`, `dist`), so the root needs no Nuxt entries.

## Use the template in a monorepo without moon (or proto)

You do not need `moon` or `proto` to use the module layout in a plain pnpm monorepo:

1. Add `modules/*`, `catalogs.nuxt-module`, `allowBuilds`, and `peerDependencyRules` (from the YAML block above) to `pnpm-workspace.yaml` (or pin the same registry versions directly if the repository does not use pnpm catalogs). In `oxfmt.config.ts`, leave `**/*.vue` to `vize`, and exclude `modules/**` from any root TypeScript 7 `oxlint --type-aware` or `tsc` check.
2. Fetch `modules/example/` from `github.com/Hebilicious/nuxt-module-template` (at a tagged release or branch, e.g. `git clone --depth 1 --branch <ref> https://github.com/Hebilicious/nuxt-module-template.git <tmp>` and copy `modules/example/` to `modules/<name>/`), then remove `moon.yml` and do not add `.moon/` or `.prototools` to the repository.
3. Update `modules/<name>/`:
   - Rename `@hebilicious/nuxt-example` and `example` / `Example` to your package name and module id across `package.json`, `src/`, `playground/`, `test/`, `README.md`, and `AGENTS.md`.
   - For a private (unpublished) module: set `"private": true`, remove `"files"`, `"publishConfig"`, and `tsdown.config.ts`.
   - Add `scripts` to `modules/<name>/package.json` for your package manager:
     ```json
     "scripts": {
       "prepare": "nuxt-module-build prepare && nuxi prepare playground",
       "dev": "nuxi dev playground",
       "typecheck": "vue-tsc -b --noEmit && vue-tsc --noEmit -p playground/tsconfig.json",
       "lint": "oxlint --type-aware --deny-warnings . && vize lint --max-warnings 0 src playground test",
       "format": "vize fmt --write 'src/**/*.vue' 'playground/**/*.vue' 'test/**/*.vue'",
       "format:check": "vize fmt --check 'src/**/*.vue' 'playground/**/*.vue' 'test/**/*.vue'",
       "test": "vp test run"
     }
     ```
     (Add `"build": "tsdown"` when publishable.)
4. Run `pnpm install`, then run the module's scripts (`pnpm --filter <package> run prepare`, `typecheck`, `lint`, `format:check`, `test`). Everything Nuxt stays inside `modules/<name>` with its own `.gitignore`.

## Add a feature

Each feature gets a test in `test/` that boots a fixture and observes it the way a user would. Read the module's `AGENTS.md` first.

| Feature | Where | Registered by | Proven by |
| --- | --- | --- | --- |
| Option | `ModuleOptions` and `defaults` in `src/module.ts`; runtime values go through `runtimeConfig.public.<configKey>` (typed by the `PublicRuntimeConfig` augmentation) | `defineNuxtModule` | A fixture setting the option, and a test that observes its effect |
| Composable | `src/runtime/composables/<name>.ts` | `addImportsDir` (already set up) | A component or page in a fixture that renders its result |
| Component | `src/runtime/components/<name>.vue`, `<script setup lang="ts" vapor>` | `addComponentsDir` with the module's prefix (already set up) | `$fetch('/')` contains its server-rendered HTML |
| Server route | `src/runtime/server/api/<route>.<method>.ts`, importing from `nuxt/server` | `addServerHandler({ route, handler: { nuxt: resolve(...) } })` in `src/module.ts` | `$fetch('/api/<name>/<route>')` answers what it should |
| Plugin | `src/runtime/plugin.ts` or a new file beside it | `addPlugin` | A fixture page that uses what it provides |
| Hook | `nuxt.hook(...)` in `setup` (do not assume client builds before server under Nuxt 5's Vite Environment API) | - | The output the hook changes, observed in a fixture |

Runtime code imports from `#app` (Vue app) or `nuxt/server` (portable server helpers across Nitro v2, Nitro v3, and Nuxt 5 server builders), never from `#imports`, `nuxt` or `@nuxt/kit`. Module code (`src/module.ts` and anything it imports at build time) loads directly with Node in Nuxt 5 (no `jiti`), so keep it Node-erasable TypeScript with explicit `.ts` extensions on relative imports.

Then run `moon run <name>:typecheck <name>:lint <name>:test`.

## Publish to npm

A module generated with `--publish` builds `dist` with `moon run <name>:build`. Publish it with pnpm, which replaces `catalog:` and `workspace:` with real versions in the packed `package.json`, and npm trusted publishing (OIDC) for provenance. [`references/release-npm.yml`](references/release-npm.yml) is a workflow to copy into `.github/workflows/`. It is a starting point that this repository's CI does not run: register the workflow as the package's trusted publisher on npmjs.com first.

## In this repository

`modules/example` is the template rendered with `--publish`. Change `nuxt-module/` and `modules/example` together; `moon run app:template-check` fails when they differ.
