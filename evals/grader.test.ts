import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildAgentCommand } from "./agents.ts";
import { selectCases } from "./cases.ts";
import { gradeSandbox } from "./grader.ts";
import { seedSandbox } from "./sandbox.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function writeFixture(
  root: string,
  relativePath: string,
  content: string
): void {
  const fullPath = path.join(root, relativePath);
  mkdirSync(path.dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content, "utf-8");
}

function makeTempDir(prefix: string): string {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeValidBannerModule(sandboxDir: string, publish: boolean): void {
  const moduleDir = path.join(sandboxDir, "modules/banner");
  const pkg = publish
    ? {
        dependencies: { "@nuxt/kit": "catalog:nuxt-module" },
        devDependencies: { nuxt: "catalog:nuxt-module" },
        exports: {
          ".": {
            import: "./src/module.ts",
            types: "./.nuxt/module-builder/types.d.mts",
          },
        },
        files: ["dist"],
        main: "./src/module.ts",
        name: "@acme/nuxt-banner",
        publishConfig: {
          exports: {
            ".": {
              import: "./dist/module.mjs",
              types: "./dist/types.d.mts",
            },
          },
          main: "./dist/module.mjs",
        },
        type: "module",
        version: "0.0.0",
      }
    : {
        dependencies: { "@nuxt/kit": "catalog:nuxt-module" },
        devDependencies: { nuxt: "catalog:nuxt-module" },
        exports: { ".": "./src/module.ts" },
        name: "@acme/nuxt-banner",
        private: true,
        type: "module",
        version: "0.0.0",
      };

  writeFixture(moduleDir, "package.json", JSON.stringify(pkg, null, 2));
  writeFixture(
    moduleDir,
    "moon.yml",
    publish
      ? 'tasks:\n  prepare:\n    command: "true"\n  build:\n    command: "true"\n'
      : 'tasks:\n  prepare:\n    command: "true"\n'
  );
  writeFixture(
    moduleDir,
    "tsconfig.json",
    '{"extends":"./.nuxt/tsconfig.json"}'
  );
  writeFixture(moduleDir, "AGENTS.md", "# @acme/nuxt-banner\n");
  writeFixture(moduleDir, ".gitignore", ".nuxt/\n.output/\ndist/\n");
  writeFixture(
    moduleDir,
    "src/module.ts",
    'export interface ModuleOptions { text: string }\nexport const defaults = { text: "Welcome" };\n'
  );
  writeFixture(
    moduleDir,
    "src/runtime/components/notice.vue",
    '<script setup lang="ts" vapor>\nconst text = "Welcome";\n</script>\n<template><p>{{ text }}</p></template>\n'
  );
  writeFixture(
    moduleDir,
    "test/fixtures/basic/app.vue",
    "<template><BannerNotice /></template>\n"
  );
  writeFixture(
    moduleDir,
    "test/e2e.test.ts",
    'import { expect, it } from "vite-plus/test";\nit("renders", () => expect(true).toBe(true));\n'
  );
}

const TESTS: readonly (readonly [string, () => void])[] = [
  [
    "selectCases returns all eval cases by default",
    () => {
      const cases = selectCases([]);
      assert.deepEqual(
        cases.map((evalCase) => evalCase.id),
        ["fresh-repo", "existing-monorepo", "plain-pnpm-monorepo"]
      );
    },
  ],
  [
    "selectCases rejects unknown case ids",
    () => {
      assert.throws(() => selectCases(["nonexistent"]), /Unknown eval case/u);
    },
  ],
  [
    "buildAgentCommand excludes user global instructions for claude",
    () => {
      const cmd = buildAgentCommand({
        agent: "claude",
        effort: "medium",
        model: "claude-opus-5-5",
        prompt: "hello",
      });
      assert.equal(cmd[0], "claude");
      assert.ok(cmd.includes("--setting-sources"));
      assert.ok(cmd.includes("--settings"));
      assert.ok(cmd.includes("--model"));
      assert.ok(cmd.includes("--effort"));
    },
  ],
  [
    "buildAgentCommand builds non-interactive commands for dsh and muse",
    () => {
      const dshCmd = buildAgentCommand({
        agent: "dsh",
        effort: undefined,
        model: undefined,
        prompt: "hello",
      });
      assert.deepEqual(dshCmd.slice(0, 4), [
        "dsh",
        "--profile",
        "headless",
        "--json",
      ]);

      const museCmd = buildAgentCommand({
        agent: "muse",
        effort: "medium",
        model: "muse-spark-1.3",
        prompt: "hello",
      });
      assert.equal(museCmd[0], "muse");
      assert.equal(museCmd[1], "exec");
      assert.ok(museCmd.includes("--yolo"));
      assert.ok(museCmd.includes("--no-foreign-personal-context"));
      assert.ok(museCmd.includes("--model"));
      assert.ok(museCmd.includes("--reasoning-effort"));
    },
  ],
  [
    "gradeSandbox passes a valid publishable module in a seeded fresh-repo sandbox",
    () => {
      const tmp = makeTempDir("nuxt-eval-fresh-");
      try {
        const [freshCase] = selectCases(["fresh-repo"]);
        assert.ok(freshCase);
        seedSandbox({
          caseId: "fresh-repo",
          destination: tmp,
          installDependencies: false,
          repoRoot: REPO_ROOT,
        });
        writeValidBannerModule(tmp, true);

        const result = gradeSandbox(tmp, freshCase, { runCommands: false });
        assert.equal(
          result.passed,
          true,
          JSON.stringify(result.checks, null, 2)
        );
      } finally {
        rmSync(tmp, { force: true, recursive: true });
      }
    },
  ],
  [
    "gradeSandbox resolves a module created inside .worktrees/<branch>",
    () => {
      const tmp = makeTempDir("nuxt-eval-wt-");
      try {
        const [freshCase] = selectCases(["fresh-repo"]);
        assert.ok(freshCase);
        const wtDir = path.join(tmp, ".worktrees/feat-banner");
        seedSandbox({
          caseId: "fresh-repo",
          destination: wtDir,
          installDependencies: false,
          repoRoot: REPO_ROOT,
        });
        writeValidBannerModule(wtDir, true);

        const result = gradeSandbox(tmp, freshCase, { runCommands: false });
        assert.equal(
          result.passed,
          true,
          JSON.stringify(result.checks, null, 2)
        );
      } finally {
        rmSync(tmp, { force: true, recursive: true });
      }
    },
  ],
  [
    "gradeSandbox passes a valid private module in a seeded existing-monorepo sandbox",
    () => {
      const tmp = makeTempDir("nuxt-eval-existing-");
      try {
        const [existingCase] = selectCases(["existing-monorepo"]);
        assert.ok(existingCase);
        seedSandbox({
          caseId: "existing-monorepo",
          destination: tmp,
          installDependencies: false,
          repoRoot: REPO_ROOT,
        });
        writeFixture(
          tmp,
          ".moon/workspace.yml",
          'projects:\n  globs: ["packages/*", "modules/*"]\ngenerator:\n  templates: ["git://github.com/Hebilicious/nuxt-module-template#main"]\n'
        );
        writeFixture(
          tmp,
          "pnpm-workspace.yaml",
          'packages:\n  - "."\n  - "packages/*"\n  - "modules/*"\ncatalog:\n  typescript: 7.0.2\ncatalogs:\n  nuxt-module:\n    nuxt: 4.7.1\n'
        );
        writeValidBannerModule(tmp, false);

        const result = gradeSandbox(tmp, existingCase, { runCommands: false });
        assert.equal(
          result.passed,
          true,
          JSON.stringify(result.checks, null, 2)
        );
      } finally {
        rmSync(tmp, { force: true, recursive: true });
      }
    },
  ],
  [
    "gradeSandbox passes a valid private module in a seeded plain-pnpm-monorepo sandbox and catches moon/proto pollution",
    () => {
      const tmp = makeTempDir("nuxt-eval-plain-");
      try {
        const [plainCase] = selectCases(["plain-pnpm-monorepo"]);
        assert.ok(plainCase);
        seedSandbox({
          caseId: "plain-pnpm-monorepo",
          destination: tmp,
          installDependencies: false,
          repoRoot: REPO_ROOT,
        });
        writeFixture(
          tmp,
          "pnpm-workspace.yaml",
          'packages:\n  - "."\n  - "packages/*"\n  - "modules/*"\ncatalog:\n  typescript: 7.0.2\ncatalogs:\n  nuxt-module:\n    nuxt: 4.7.1\n'
        );
        writeValidBannerModule(tmp, false);
        rmSync(path.join(tmp, "modules/banner/moon.yml"), { force: true });
        writeFixture(
          tmp,
          "modules/banner/package.json",
          JSON.stringify(
            {
              dependencies: { "@nuxt/kit": "catalog:nuxt-module" },
              devDependencies: { nuxt: "catalog:nuxt-module" },
              exports: { ".": "./src/module.ts" },
              name: "@acme/nuxt-banner",
              private: true,
              scripts: {
                "format:check": "true",
                lint: "true",
                prepare: "true",
                test: "true",
                typecheck: "true",
              },
              type: "module",
              version: "0.0.0",
            },
            null,
            2
          )
        );

        const passing = gradeSandbox(tmp, plainCase, { runCommands: false });
        assert.equal(
          passing.passed,
          true,
          JSON.stringify(passing.checks, null, 2)
        );

        writeFixture(tmp, ".prototools", 'node = "26"\n');
        writeFixture(
          tmp,
          "modules/banner/moon.yml",
          'language: "typescript"\n'
        );
        const failing = gradeSandbox(tmp, plainCase, { runCommands: false });
        assert.equal(failing.passed, false);
        const failedNames = new Set(
          failing.checks
            .filter((check) => !check.passed)
            .map((check) => check.name)
        );
        assert.ok(failedNames.has("no-root-pollution"));
        assert.ok(failedNames.has("module-layout"));
      } finally {
        rmSync(tmp, { force: true, recursive: true });
      }
    },
  ],
  [
    "gradeSandbox catches root Nuxt pollution, non-Vapor components, and wrong publish mode",
    () => {
      const tmp = makeTempDir("nuxt-eval-bad-");
      try {
        const [existingCase] = selectCases(["existing-monorepo"]);
        assert.ok(existingCase);
        seedSandbox({
          caseId: "existing-monorepo",
          destination: tmp,
          installDependencies: false,
          repoRoot: REPO_ROOT,
        });
        writeValidBannerModule(tmp, true);
        writeFixture(tmp, "nuxt.config.ts", "export default {};\n");
        writeFixture(
          tmp,
          "modules/banner/src/runtime/components/notice.vue",
          '<script setup lang="ts">\n</script>\n<template><p>No vapor</p></template>\n'
        );

        const result = gradeSandbox(tmp, existingCase, { runCommands: false });
        assert.equal(result.passed, false);
        const failedNames = new Set(
          result.checks
            .filter((check) => !check.passed)
            .map((check) => check.name)
        );
        assert.ok(failedNames.has("no-root-pollution"));
        assert.ok(failedNames.has("package-contract"));
        assert.ok(failedNames.has("feature-implementation"));
        assert.ok(failedNames.has("workspace-wiring"));
      } finally {
        rmSync(tmp, { force: true, recursive: true });
      }
    },
  ],
];

for (const [name, fn] of TESTS) {
  fn();
  process.stdout.write(`ok - ${name}\n`);
}
