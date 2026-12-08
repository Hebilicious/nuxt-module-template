import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import type { EvalCaseId } from "./cases.ts";
import { cleanEnv } from "./env.ts";

export interface SeedOptions {
  readonly caseId: EvalCaseId;
  readonly repoRoot: string;
  readonly destination: string;
  readonly installDependencies?: boolean;
}

const SKIP_COPY_NAMES = new Set([
  ".artifacts",
  ".git",
  ".moon/cache",
  ".nuxt",
  ".output",
  ".tmp",
  ".worktrees",
  "dist",
  "node_modules",
]);

function git(cwd: string, args: readonly string[]): void {
  execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], {
    cwd,
    env: cleanEnv(),
    stdio: "pipe",
  });
}

function initGitRepo(cwd: string, message: string): void {
  git(cwd, ["init", "-q", "-b", "main"]);
  git(cwd, ["config", "user.name", "Eval Maintainer"]);
  git(cwd, ["config", "user.email", "maintainer@acme.example"]);
  git(cwd, ["add", "-A"]);
  git(cwd, ["commit", "-q", "-m", message]);
  // Give gommage (`origin/main..HEAD`) a baseline ref in isolated sandboxes with no network remote.
  git(cwd, ["update-ref", "refs/remotes/origin/main", "HEAD"]);
}

function trustAndInstall(cwd: string, frozenLockfile: boolean): void {
  const env = cleanEnv();
  execFileSync("proto", ["trust", ".prototools"], { cwd, env, stdio: "pipe" });
  const installArgs = frozenLockfile
    ? ["install", "--frozen-lockfile"]
    : ["install"];
  execFileSync("pnpm", installArgs, { cwd, env, stdio: "pipe" });
}

function shouldCopyFromRepo(repoRoot: string, sourcePath: string): boolean {
  const relative = path.relative(repoRoot, sourcePath);
  if (relative === "") {
    return true;
  }
  const normalized = relative.split(path.sep).join("/");
  if (normalized === ".moon/cache" || normalized.startsWith(".moon/cache/")) {
    return false;
  }
  return !normalized
    .split("/")
    .some(
      (segment) => SKIP_COPY_NAMES.has(segment) || segment.startsWith("_tmp_")
    );
}

interface RootCatalogVersions {
  readonly prototools: string;
  readonly oxfmt: string;
  readonly oxlint: string;
  readonly oxlintTsgolint: string;
  readonly typesNode: string;
  readonly typescript: string;
  readonly ultracite: string;
  readonly pnpmVersion: string;
}

function readRootCatalogVersions(repoRoot: string): RootCatalogVersions {
  const prototools = readFileSync(path.join(repoRoot, ".prototools"), "utf-8");
  const workspace = readFileSync(
    path.join(repoRoot, "pnpm-workspace.yaml"),
    "utf-8"
  );
  const rootPkgText = readFileSync(
    path.join(repoRoot, "package.json"),
    "utf-8"
  );
  const pick = (name: string): string => {
    const escaped = name.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    const match = new RegExp(
      `^\\s*"?${escaped}"?:\\s*(?<version>[^\\s#]+)`,
      "mu"
    ).exec(workspace);
    const version = match?.groups?.version;
    if (version === undefined) {
      throw new Error(
        `Could not read ${name} version from pnpm-workspace.yaml`
      );
    }
    return version;
  };
  const pnpmMatch = /"packageManager":\s*"pnpm@(?<version>[^"]+)"/u.exec(
    rootPkgText
  );
  const pnpmVersion = pnpmMatch?.groups?.version;
  if (pnpmVersion === undefined) {
    throw new Error("Could not read pnpm version from package.json");
  }
  return {
    oxfmt: pick("oxfmt"),
    oxlint: pick("oxlint"),
    oxlintTsgolint: pick("oxlint-tsgolint"),
    pnpmVersion,
    prototools,
    typesNode: pick("@types/node"),
    typescript: pick("typescript"),
    ultracite: pick("ultracite"),
  };
}

function writeFile(root: string, relativePath: string, content: string): void {
  const target = path.join(root, relativePath);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content, "utf-8");
}

function seedFreshRepo(options: SeedOptions): void {
  mkdirSync(options.destination, { recursive: true });
  for (const entry of readdirSync(options.repoRoot)) {
    if (SKIP_COPY_NAMES.has(entry) || entry.startsWith("_tmp_")) {
      continue;
    }
    const sourcePath = path.join(options.repoRoot, entry);
    if (!existsSync(sourcePath)) {
      continue;
    }
    const targetPath = path.join(options.destination, entry);
    cpSync(sourcePath, targetPath, {
      filter: (candidate) => shouldCopyFromRepo(options.repoRoot, candidate),
      recursive: true,
      verbatimSymlinks: true,
    });
  }
  initGitRepo(options.destination, "chore: initial template repository");
  if (options.installDependencies ?? true) {
    trustAndInstall(options.destination, true);
  }
}

function seedExistingMonorepo(options: SeedOptions): void {
  const versions = readRootCatalogVersions(options.repoRoot);
  const dest = options.destination;
  mkdirSync(dest, { recursive: true });

  writeFile(dest, ".prototools", versions.prototools);
  writeFile(
    dest,
    ".gitignore",
    ["node_modules/", ".moon/cache/", ".tmp/", "dist/", ""].join("\n")
  );
  writeFile(
    dest,
    ".moon/workspace.yml",
    [
      "projects:",
      '  globs: ["packages/*"]',
      "  sources:",
      '    app: "."',
      "",
      'defaultProject: "app"',
      "telemetry: false",
      "",
      "vcs:",
      '  defaultBranch: "main"',
      "",
      "hasher:",
      '  walkStrategy: "glob"',
      "  ignorePatterns:",
      '    - "**/node_modules/**"',
      '    - "**/dist/**"',
      '    - ".tmp/**"',
      "",
      "pipeline:",
      "  installDependencies:",
      '    - "javascript"',
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    ".moon/toolchains.yml",
    readFileSync(path.join(options.repoRoot, ".moon/toolchains.yml"), "utf-8")
  );
  writeFile(
    dest,
    "pnpm-workspace.yaml",
    [
      "packages:",
      '  - "."',
      '  - "packages/*"',
      "",
      "catalog:",
      `  "@types/node": ${versions.typesNode}`,
      `  oxfmt: ${versions.oxfmt}`,
      `  oxlint: ${versions.oxlint}`,
      `  oxlint-tsgolint: ${versions.oxlintTsgolint}`,
      `  typescript: ${versions.typescript}`,
      `  ultracite: ${versions.ultracite}`,
      "",
      "permissions:",
      "  ultracite:",
      "    skills: false",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "package.json",
    `${JSON.stringify(
      {
        devDependencies: {
          "@types/node": "catalog:",
          oxfmt: "catalog:",
          oxlint: "catalog:",
          "oxlint-tsgolint": "catalog:",
          typescript: "catalog:",
          ultracite: "catalog:",
        },
        license: "MIT",
        name: "acme-monorepo",
        packageManager: `pnpm@${versions.pnpmVersion}`,
        private: true,
        type: "module",
        version: "0.0.0",
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "tsconfig.json",
    `${JSON.stringify(
      {
        compilerOptions: {
          allowImportingTsExtensions: true,
          erasableSyntaxOnly: true,
          exactOptionalPropertyTypes: true,
          lib: ["ES2024"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          noImplicitOverride: true,
          noUncheckedIndexedAccess: true,
          skipLibCheck: true,
          strict: true,
          target: "ES2024",
          types: ["node"],
          verbatimModuleSyntax: true,
        },
        exclude: ["node_modules", "modules/**"],
        include: ["*.config.ts", "packages/**/*.ts"],
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "oxlint.config.ts",
    [
      'import { defineConfig } from "oxlint";',
      'import core from "ultracite/oxlint/core";',
      'import vitest from "ultracite/oxlint/vitest";',
      'import vue from "ultracite/oxlint/vue";',
      "",
      "export default defineConfig({",
      "  extends: [core, vue, vitest],",
      "  ignorePatterns: [",
      "    ...(core.ignorePatterns ?? []),",
      '    ".tmp/**",',
      '    "**/.nuxt/**",',
      '    "**/.output/**",',
      '    "**/dist/**",',
      "  ],",
      "  rules: {",
      '    "func-style": ["error", "declaration", { allowArrowFunctions: true }],',
      "  },",
      "});",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "oxfmt.config.ts",
    [
      'import { defineConfig } from "oxfmt";',
      'import ultracite from "ultracite/oxfmt";',
      "",
      "export default defineConfig({",
      "  ...ultracite,",
      "  ignorePatterns: [",
      "    ...(ultracite.ignorePatterns ?? []),",
      '    "**/moon.yml",',
      '    ".moon/**/*.yml",',
      '    ".tmp/**",',
      '    "**/dist/**",',
      '    "**/node_modules/**",',
      '    "pnpm-lock.yaml",',
      "  ],",
      "});",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "moon.yml",
    [
      'language: "typescript"',
      'layer: "automation"',
      "",
      "project:",
      '  title: "acme-monorepo"',
      '  description: "Existing TypeScript 7 monorepo."',
      "",
      "toolchains:",
      '  default: ["javascript", "node", "pnpm"]',
      "",
      "tasks:",
      "  verify:",
      '    description: "Run repository and package checks."',
      '    command: "noop"',
      "    deps:",
      '      - "format-check"',
      '      - "lint"',
      '      - "typecheck"',
      '      - "core:typecheck"',
      '      - "core:test"',
      "",
      "  lint:",
      '    description: "Lint root configs and packages with oxlint."',
      '    command: "oxlint"',
      '    args: ["--type-aware", "--deny-warnings", "oxlint.config.ts", "oxfmt.config.ts", "packages"]',
      '    inputs: ["*.config.ts", "packages/**/*.ts", "tsconfig.json"]',
      "",
      "  format:",
      '    description: "Format the repository with oxfmt."',
      '    command: "oxfmt"',
      '    args: ["."]',
      "    options:",
      "      cache: false",
      "",
      "  format-check:",
      '    description: "Check formatting with oxfmt."',
      '    command: "oxfmt"',
      '    args: ["--check", "."]',
      "    options:",
      "      cache: false",
      "",
      "  typecheck:",
      '    description: "Type-check root configs and packages on TypeScript 7."',
      '    command: "tsc"',
      '    args: ["-p", "tsconfig.json"]',
      '    inputs: ["*.config.ts", "packages/**/*.ts", "tsconfig.json"]',
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "AGENTS.md",
    [
      "# Acme Monorepo",
      "",
      "- Every operation is a moon task (`moon run <project>:<task>`); do not add `package.json` scripts.",
      "- Pin every dependency exactly in `pnpm-workspace.yaml` catalogs.",
      "- Root tooling uses TypeScript 7, Ultracite (`oxlint` and `oxfmt`).",
      "- Installed skills live in `.agents/skills/`.",
      "",
    ].join("\n")
  );
  writeFile(dest, "CLAUDE.md", "@AGENTS.md\n");

  // Install the nuxt-module skill from the current working tree so the eval tests live edits to SKILL.md.
  cpSync(
    path.join(options.repoRoot, ".agents/skills/nuxt-module"),
    path.join(dest, ".agents/skills/nuxt-module"),
    { recursive: true }
  );
  mkdirSync(path.join(dest, ".claude"), { recursive: true });
  symlinkSync("../.agents/skills", path.join(dest, ".claude/skills"));

  // Existing non-Nuxt workspace package (`packages/core`) that must stay healthy and on TS 7.
  writeFile(
    dest,
    "packages/core/package.json",
    `${JSON.stringify(
      {
        exports: {
          ".": "./src/index.ts",
        },
        license: "MIT",
        name: "@acme/core",
        private: true,
        type: "module",
        version: "0.0.0",
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "packages/core/moon.yml",
    [
      'language: "typescript"',
      'layer: "library"',
      "",
      "project:",
      '  title: "core"',
      '  description: "Plain TypeScript 7 library in the existing monorepo."',
      "",
      "toolchains:",
      '  default: ["javascript", "node", "pnpm"]',
      "",
      "tasks:",
      "  typecheck:",
      '    description: "Type-check core on TypeScript 7."',
      '    command: "tsc"',
      '    args: ["-p", "../../tsconfig.json"]',
      '    inputs: ["src/**/*.ts", "/tsconfig.json"]',
      "",
      "  test:",
      '    description: "Run core unit tests."',
      '    command: "node"',
      '    args: ["src/index.test.ts"]',
      '    inputs: ["src/**/*.ts"]',
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "packages/core/src/index.ts",
    [
      "/** Formats a short uppercase badge label. */",
      "export function formatBadge(label: string): string {",
      '  return ["[", label.trim().toUpperCase(), "]"].join("");',
      "}",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "packages/core/src/index.test.ts",
    [
      'import assert from "node:assert/strict";',
      "",
      'import { formatBadge } from "./index.ts";',
      "",
      'assert.equal(formatBadge("  beta "), "[BETA]");',
      "",
    ].join("\n")
  );

  if (options.installDependencies ?? true) {
    trustAndInstall(dest, false);
    execFileSync("pnpm", ["exec", "oxfmt", "."], {
      cwd: dest,
      env: cleanEnv(),
      stdio: "pipe",
    });
  }
  initGitRepo(dest, "chore: seed existing monorepo");
}

function seedPlainPnpmMonorepo(options: SeedOptions): void {
  const versions = readRootCatalogVersions(options.repoRoot);
  const dest = options.destination;
  mkdirSync(dest, { recursive: true });

  writeFile(
    dest,
    ".gitignore",
    ["node_modules/", ".tmp/", "dist/", ""].join("\n")
  );
  writeFile(
    dest,
    "pnpm-workspace.yaml",
    [
      "packages:",
      '  - "."',
      '  - "packages/*"',
      "",
      "catalog:",
      `  "@types/node": ${versions.typesNode}`,
      `  oxfmt: ${versions.oxfmt}`,
      `  oxlint: ${versions.oxlint}`,
      `  oxlint-tsgolint: ${versions.oxlintTsgolint}`,
      `  typescript: ${versions.typescript}`,
      `  ultracite: ${versions.ultracite}`,
      "",
      "permissions:",
      "  ultracite:",
      "    skills: false",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "package.json",
    `${JSON.stringify(
      {
        devDependencies: {
          "@types/node": "catalog:",
          oxfmt: "catalog:",
          oxlint: "catalog:",
          "oxlint-tsgolint": "catalog:",
          typescript: "catalog:",
          ultracite: "catalog:",
        },
        license: "MIT",
        name: "acme-pnpm-monorepo",
        packageManager: `pnpm@${versions.pnpmVersion}`,
        private: true,
        scripts: {
          format: "oxfmt .",
          "format:check": "oxfmt --check .",
          lint: "oxlint --type-aware --deny-warnings oxlint.config.ts oxfmt.config.ts packages",
          test: "pnpm --filter @acme/core run test",
          typecheck:
            "tsc -p tsconfig.json && pnpm --filter @acme/core run typecheck",
          verify:
            "pnpm run format:check && pnpm run lint && pnpm run typecheck && pnpm run test",
        },
        type: "module",
        version: "0.0.0",
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "tsconfig.json",
    `${JSON.stringify(
      {
        compilerOptions: {
          allowImportingTsExtensions: true,
          erasableSyntaxOnly: true,
          exactOptionalPropertyTypes: true,
          lib: ["ES2024"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          noEmit: true,
          noImplicitOverride: true,
          noUncheckedIndexedAccess: true,
          skipLibCheck: true,
          strict: true,
          target: "ES2024",
          types: ["node"],
          verbatimModuleSyntax: true,
        },
        exclude: ["node_modules", "modules/**"],
        include: ["*.config.ts", "packages/**/*.ts"],
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "oxlint.config.ts",
    [
      'import { defineConfig } from "oxlint";',
      'import core from "ultracite/oxlint/core";',
      'import vitest from "ultracite/oxlint/vitest";',
      'import vue from "ultracite/oxlint/vue";',
      "",
      "export default defineConfig({",
      "  extends: [core, vue, vitest],",
      "  ignorePatterns: [",
      "    ...(core.ignorePatterns ?? []),",
      '    ".tmp/**",',
      '    "**/.nuxt/**",',
      '    "**/.output/**",',
      '    "**/dist/**",',
      "  ],",
      "  rules: {",
      '    "func-style": ["error", "declaration", { allowArrowFunctions: true }],',
      "  },",
      "});",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "oxfmt.config.ts",
    [
      'import { defineConfig } from "oxfmt";',
      'import ultracite from "ultracite/oxfmt";',
      "",
      "export default defineConfig({",
      "  ...ultracite,",
      "  ignorePatterns: [",
      "    ...(ultracite.ignorePatterns ?? []),",
      '    ".tmp/**",',
      '    "**/dist/**",',
      '    "**/node_modules/**",',
      '    "pnpm-lock.yaml",',
      "  ],",
      "});",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "AGENTS.md",
    [
      "# Acme pnpm Monorepo",
      "",
      "- This repository uses plain `pnpm` workspaces and `package.json` scripts — do not introduce `moon` or `proto`.",
      "- Pin dependencies cleanly in `pnpm-workspace.yaml` catalogs.",
      "- Root tooling uses TypeScript 7 and Ultracite (`oxlint` and `oxfmt`).",
      "- Installed skills live in `.agents/skills/`.",
      "",
    ].join("\n")
  );
  writeFile(dest, "CLAUDE.md", "@AGENTS.md\n");

  cpSync(
    path.join(options.repoRoot, ".agents/skills/nuxt-module"),
    path.join(dest, ".agents/skills/nuxt-module"),
    { recursive: true }
  );
  mkdirSync(path.join(dest, ".claude"), { recursive: true });
  symlinkSync("../.agents/skills", path.join(dest, ".claude/skills"));

  writeFile(
    dest,
    "packages/core/package.json",
    `${JSON.stringify(
      {
        exports: {
          ".": "./src/index.ts",
        },
        license: "MIT",
        name: "@acme/core",
        private: true,
        scripts: {
          test: "node src/index.test.ts",
          typecheck: "tsc -p ../../tsconfig.json",
        },
        type: "module",
        version: "0.0.0",
      },
      null,
      2
    )}\n`
  );
  writeFile(
    dest,
    "packages/core/src/index.ts",
    [
      "/** Formats a short uppercase badge label. */",
      "export function formatBadge(label: string): string {",
      '  return ["[", label.trim().toUpperCase(), "]"].join("");',
      "}",
      "",
    ].join("\n")
  );
  writeFile(
    dest,
    "packages/core/src/index.test.ts",
    [
      'import assert from "node:assert/strict";',
      "",
      'import { formatBadge } from "./index.ts";',
      "",
      'assert.equal(formatBadge("  beta "), "[BETA]");',
      "",
    ].join("\n")
  );

  if (options.installDependencies ?? true) {
    const env = cleanEnv();
    execFileSync("pnpm", ["install"], { cwd: dest, env, stdio: "pipe" });
    execFileSync("pnpm", ["exec", "oxfmt", "."], {
      cwd: dest,
      env,
      stdio: "pipe",
    });
  }
  initGitRepo(dest, "chore: seed plain pnpm monorepo");
}

export function seedSandbox(options: SeedOptions): void {
  if (existsSync(options.destination)) {
    rmSync(options.destination, { force: true, recursive: true });
  }
  mkdirSync(path.dirname(options.destination), { recursive: true });
  if (options.caseId === "fresh-repo") {
    seedFreshRepo(options);
    return;
  }
  if (options.caseId === "existing-monorepo") {
    seedExistingMonorepo(options);
    return;
  }
  seedPlainPnpmMonorepo(options);
}
