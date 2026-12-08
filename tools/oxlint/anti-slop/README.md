# Vendored anti-slop rules

Vendored from `dmmulroy/anti-slop` at commit `c44ef22` (through `Hebilicious/heb-stack`, without its Effect rules), under the MIT license in `LICENSE`. `vendor/eslint-stylistic/` is ESLint Stylistic code that upstream vendors in turn; its own `UPSTREAM.md` and `LICENSE` sit beside it.

A project built from this template receives storage, network, worker, URL, and imported-file data as `unknown` and validates it at explicit boundaries. The vendored rules therefore accept documented `BOUNDARY:` exceptions for those contracts through the `allowWithBoundaryComment` option, which `shared/boundary-comment.ts` implements once. `no-known-value-widening` accepts the exception on the type guard itself, so a guard that revalidates migrated records or typed caller input says so where it is declared. `typeof` is permitted inside type guards. Necessary assertions require an adjacent, evidence-bearing `SAFETY:` comment.

Some vendored rules are registered but not enabled in `oxlint.config.ts`:

| Rule | Why it is off |
| --- | --- |
| `anti-slop/no-array-filter-map` | It rewrites readable `filter`/`map` chains for an allocation cost no measurement has shown. |
| `anti-slop/require-readable-spacing` | Its blank-line policy is a style choice this template leaves to the project that adopts it. |

`no-module-level-mutable-state` keeps module runtime code free of module-level `let` and `var`, which every request a Nitro server handles would share. Tooling, configuration and tests are exempt in `oxlint.config.ts`.

## Taking upstream changes

Our local edits are the `BOUNDARY:` options, `no-wall-clock-budget`, `no-module-level-mutable-state`, and three semantic changes: `no-runtime-typeof` exempts closures nested anywhere inside a type guard, `no-unknown-parameters` with `allowInTypeGuards` skips every parameter of a type guard, and `shared/lexical-type-parameters.ts` reads only own properties. To take a newer upstream commit, format the upstream `src/` trees at the old and new commits with this repository's `oxfmt`, then `git merge-file` each vendored file against them, so formatting does not register as a conflict. Copy every file upstream adds, license and provenance files included.
