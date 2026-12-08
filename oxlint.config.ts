import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import vitest from "ultracite/oxlint/vitest";
import vue from "ultracite/oxlint/vue";

/**
 * Ultracite's core, Vue and Vitest presets, with the vendored anti-slop rules on top. `tools/oxlint/anti-slop/README.md`
 * explains the anti-slop rules that stay off. Three Ultracite rules are adjusted, each kept to its intent:
 *
 * - `func-style` asks for one style; this code declares named functions and keeps arrows for callbacks.
 * - `no-use-before-define` still reports a read before definition in the same scope, which throws; a hoisted function
 *   may sit below its caller, so a module reads top-down.
 * - `import/no-default-export` is off for the files Nuxt and Nitro load by their default export.
 */
export default defineConfig({
  extends: [core, vue, vitest],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    ".artifacts/**",
    ".tmp/**",
    ".worktrees/**",
    "**/.nuxt/**",
    "**/.output/**",
    "**/.vize/**",
    "**/dist/**",
    "tools/oxlint/anti-slop/**",
  ],
  jsPlugins: [
    { name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" },
  ],
  overrides: [
    {
      files: ["tools/**", "**/*.config.ts", "**/test/**"],
      rules: { "anti-slop/no-module-level-mutable-state": "off" },
    },
  ],
  rules: {
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-conditional-empty-object-spread": "error",
    "anti-slop/no-known-value-widening": [
      "error",
      { allowWithBoundaryComment: true },
    ],
    "anti-slop/no-module-level-mutable-state": "error",
    "anti-slop/no-module-mocking": "error",
    "anti-slop/no-object-parameters": [
      "error",
      { allowWithBoundaryComment: true },
    ],
    "anti-slop/no-reduce-accumulator-copy": "error",
    "anti-slop/no-reflect-apply": "error",
    "anti-slop/no-reflect-get": ["error", { allowWithBoundaryComment: true }],
    "anti-slop/no-runtime-typeof": [
      "error",
      { allowInTypeGuards: true, allowWithBoundaryComment: true },
    ],
    "anti-slop/no-shape-in-symbol-names": "error",
    "anti-slop/no-unbounded-wait": "error",
    "anti-slop/no-unknown-parameters": [
      "error",
      { allowInTypeGuards: true, allowWithBoundaryComment: true },
    ],
    "anti-slop/no-unknown-returns": [
      "error",
      { allowWithBoundaryComment: true },
    ],
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unsafe-dictionary-type": [
      "error",
      { allowWithBoundaryComment: true },
    ],
    "anti-slop/no-wall-clock-budget": "error",
    "anti-slop/no-widen-then-assert": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "error",
    "func-style": ["error", "declaration", { allowArrowFunctions: true }],
    "no-use-before-define": [
      "error",
      { classes: true, functions: false, variables: false },
    ],
  },
});
