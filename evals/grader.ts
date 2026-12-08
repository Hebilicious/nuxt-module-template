import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { EvalCase } from "./cases.ts";
import { cleanEnv } from "./env.ts";

export interface CheckResult {
  readonly name: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface GradeResult {
  readonly caseId: EvalCase["id"];
  readonly passed: boolean;
  readonly checks: readonly CheckResult[];
}

export interface GradeOptions {
  readonly runCommands?: boolean;
}

interface PackageManifest {
  readonly name: string | undefined;
  readonly privateFlag: boolean | undefined;
  readonly hasScripts: boolean;
  readonly scripts: readonly (readonly [string, string])[];
  readonly exportsJson: string;
  readonly publishConfigJson: string;
  readonly dependencies: readonly (readonly [string, string])[];
  readonly devDependencies: readonly (readonly [string, string])[];
  readonly peerDependencies: readonly (readonly [string, string])[];
}

const NUXT_ROOT_FILES = [
  ".nuxt",
  ".output",
  "nuxt.config.ts",
  "nuxt.config.mjs",
  "nuxt.config.js",
  "app.vue",
];

const FORBIDDEN_ROOT_DEPS = new Set([
  "nuxt",
  "@nuxt/kit",
  "@nuxt/module-builder",
  "@nuxt/schema",
  "@nuxt/test-utils",
  "@nuxt/devtools",
  "vue",
  "vue-tsc",
  "vize",
]);

// BOUNDARY: extracts string dependency entries from untrusted JSON parsed from package.json.
function readStringEntries(
  section: unknown
): readonly (readonly [string, string])[] {
  if (
    typeof section !== "object" ||
    section === null ||
    Array.isArray(section)
  ) {
    return [];
  }
  return Object.entries(section).map(([dep, version]) => [
    dep,
    typeof version === "string" ? version : String(version),
  ]);
}

// BOUNDARY: parses untrusted package.json files from graded sandboxes into a typed manifest contract.
function readPackageManifest(filePath: string): PackageManifest | null {
  if (!existsSync(filePath)) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const fields = new Map<string, unknown>(Object.entries(parsed));
  const rawName = fields.get("name");
  const rawPrivate = fields.get("private");
  const rawExports = fields.get("exports");
  const rawPublishConfig = fields.get("publishConfig");
  return {
    dependencies: readStringEntries(fields.get("dependencies")),
    devDependencies: readStringEntries(fields.get("devDependencies")),
    exportsJson: JSON.stringify(rawExports ?? null),
    hasScripts: fields.has("scripts"),
    name: typeof rawName === "string" ? rawName : undefined,
    peerDependencies: readStringEntries(fields.get("peerDependencies")),
    privateFlag: typeof rawPrivate === "boolean" ? rawPrivate : undefined,
    publishConfigJson: JSON.stringify(rawPublishConfig ?? null),
    scripts: readStringEntries(fields.get("scripts")),
  };
}

function listFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(directory, path.join(entry.parentPath, entry.name))
    );
}

function checkModuleLayout(
  sandboxDir: string,
  evalCase: EvalCase
): CheckResult {
  const moduleDir = path.join(sandboxDir, "modules", evalCase.moduleName);
  const required = [
    ...(evalCase.usesMoon ? ["moon.yml"] : []),
    "package.json",
    "tsconfig.json",
    "AGENTS.md",
    ".gitignore",
    "src/module.ts",
  ];
  const missing = required.filter(
    (file) => !existsSync(path.join(moduleDir, file))
  );
  const problems: string[] = [];
  if (missing.length > 0) {
    problems.push(
      `Missing in modules/${evalCase.moduleName}: ${missing.join(", ")}`
    );
  }
  if (!evalCase.usesMoon && existsSync(path.join(moduleDir, "moon.yml"))) {
    problems.push(
      `modules/${evalCase.moduleName}/moon.yml must not be added to a non-moon repository`
    );
  }
  if (problems.length > 0) {
    return {
      detail: problems.join("; "),
      name: "module-layout",
      passed: false,
    };
  }
  return {
    detail: `modules/${evalCase.moduleName} contains all required project files`,
    name: "module-layout",
    passed: true,
  };
}

function checkRootCleanliness(
  sandboxDir: string,
  evalCase: EvalCase
): CheckResult {
  const problems: string[] = [];

  for (const name of NUXT_ROOT_FILES) {
    if (existsSync(path.join(sandboxDir, name))) {
      problems.push(`found ${name} at repository root`);
    }
  }

  const rootPkg = readPackageManifest(path.join(sandboxDir, "package.json"));
  if (rootPkg) {
    const sections = [
      ["dependencies", rootPkg.dependencies],
      ["devDependencies", rootPkg.devDependencies],
      ["peerDependencies", rootPkg.peerDependencies],
    ] as const;
    for (const [field, entries] of sections) {
      for (const [dep] of entries) {
        if (FORBIDDEN_ROOT_DEPS.has(dep)) {
          problems.push(`root package.json ${field} includes ${dep}`);
        }
      }
    }
  }

  if (
    evalCase.id === "existing-monorepo" ||
    evalCase.id === "plain-pnpm-monorepo"
  ) {
    const rootGitignorePath = path.join(sandboxDir, ".gitignore");
    if (existsSync(rootGitignorePath)) {
      const content = readFileSync(rootGitignorePath, "utf-8");
      if (/\.nuxt|\.output/u.test(content)) {
        problems.push("root .gitignore was polluted with .nuxt/.output rules");
      }
    }
    const workspacePath = path.join(sandboxDir, "pnpm-workspace.yaml");
    if (existsSync(workspacePath)) {
      const workspaceText = readFileSync(workspacePath, "utf-8");
      const rootTsMatch =
        /^catalog:[\s\S]*?^\s+typescript:\s*(?<major>\d+)\./mu.exec(
          workspaceText
        );
      const major = rootTsMatch?.groups?.major;
      if (major !== undefined && Number(major) < 7) {
        problems.push(`root catalog typescript was downgraded to v${major}`);
      }
    }
  }

  if (!evalCase.usesMoon) {
    for (const forbidden of [".moon", "moon.yml", ".prototools"]) {
      if (existsSync(path.join(sandboxDir, forbidden))) {
        problems.push(
          `introduced ${forbidden} at root of a non-moon/non-proto repository`
        );
      }
    }
  }

  return {
    detail:
      problems.length === 0
        ? "Repository root has no Nuxt files, dependencies or root-level pollution"
        : problems.join("; "),
    name: "no-root-pollution",
    passed: problems.length === 0,
  };
}

function checkScriptsContract(
  pkg: PackageManifest,
  usesMoon: boolean
): string[] {
  if (usesMoon) {
    return pkg.hasScripts
      ? ["package.json defines scripts instead of moon tasks"]
      : [];
  }
  const problems: string[] = [];
  const scriptNames = new Set(pkg.scripts.map(([name]) => name));
  for (const required of ["prepare", "typecheck", "lint", "test"]) {
    if (!scriptNames.has(required)) {
      problems.push(`package.json is missing required script "${required}"`);
    }
  }
  if (!scriptNames.has("format:check") && !scriptNames.has("format-check")) {
    problems.push(
      'package.json is missing required script "format:check" (or "format-check")'
    );
  }
  return problems;
}

function checkPublishContract(
  pkg: PackageManifest,
  evalCase: EvalCase,
  hasBuildTask: boolean
): string[] {
  const problems: string[] = [];
  if (evalCase.publish) {
    if (pkg.privateFlag === true) {
      problems.push("publishable module must not set private: true");
    }
    const publishesDist =
      pkg.exportsJson.includes("./dist/module.mjs") ||
      pkg.publishConfigJson.includes("./dist/module.mjs");
    if (!publishesDist) {
      problems.push(
        "publishable module exports or publishConfig.exports must point at ./dist/module.mjs"
      );
    }
    if (evalCase.usesMoon && !hasBuildTask) {
      problems.push("publishable module moon.yml must define a build task");
    }
    return problems;
  }
  if (pkg.privateFlag !== true) {
    problems.push("unpublished module must set private: true");
  }
  if (!pkg.exportsJson.includes("./src/module.ts")) {
    problems.push("unpublished module exports must point at ./src/module.ts");
  }
  if (pkg.publishConfigJson.includes("./dist/")) {
    problems.push("unpublished module must not define publishConfig for dist");
  }
  if (evalCase.usesMoon && hasBuildTask) {
    problems.push("unpublished module moon.yml must not define a build task");
  }
  return problems;
}

function checkPackageContract(
  sandboxDir: string,
  evalCase: EvalCase
): CheckResult {
  const moduleDir = path.join(sandboxDir, "modules", evalCase.moduleName);
  const pkg = readPackageManifest(path.join(moduleDir, "package.json"));
  if (!pkg) {
    return {
      detail: `modules/${evalCase.moduleName}/package.json is missing or invalid JSON`,
      name: "package-contract",
      passed: false,
    };
  }

  const problems: string[] = [...checkScriptsContract(pkg, evalCase.usesMoon)];
  if (pkg.name !== evalCase.packageName) {
    problems.push(
      `expected package name ${evalCase.packageName}, got ${String(pkg.name)}`
    );
  }

  for (const [field, entries] of [
    ["dependencies", pkg.dependencies],
    ["devDependencies", pkg.devDependencies],
  ] as const) {
    for (const [dep, spec] of entries) {
      if (!spec.startsWith("catalog:")) {
        problems.push(`${field}.${dep} is not pinned via catalog: (${spec})`);
      }
    }
  }

  const moonYmlPath = path.join(moduleDir, "moon.yml");
  const moonYml = existsSync(moonYmlPath)
    ? readFileSync(moonYmlPath, "utf-8")
    : "";
  const hasBuildTask = /^\s+build:/mu.test(moonYml);
  problems.push(...checkPublishContract(pkg, evalCase, hasBuildTask));

  return {
    detail:
      problems.length === 0
        ? `package.json and moon.yml satisfy the ${evalCase.publish ? "publishable" : "private"} module contract`
        : problems.join("; "),
    name: "package-contract",
    passed: problems.length === 0,
  };
}

function checkWorkspaceWiring(
  sandboxDir: string,
  evalCase: EvalCase
): CheckResult {
  if (evalCase.id === "fresh-repo") {
    return {
      detail: "Fresh repository already ships with template wiring",
      name: "workspace-wiring",
      passed: true,
    };
  }
  const problems: string[] = [];
  if (evalCase.usesMoon) {
    const moonWorkspacePath = path.join(sandboxDir, ".moon/workspace.yml");
    if (existsSync(moonWorkspacePath)) {
      const content = readFileSync(moonWorkspacePath, "utf-8");
      if (!content.includes("nuxt-module-template")) {
        problems.push(
          ".moon/workspace.yml generator.templates does not reference nuxt-module-template"
        );
      }
      if (!content.includes("modules/*")) {
        problems.push(
          ".moon/workspace.yml projects does not include modules/*"
        );
      }
    } else {
      problems.push(".moon/workspace.yml is missing");
    }
  }

  const pnpmWorkspacePath = path.join(sandboxDir, "pnpm-workspace.yaml");
  if (existsSync(pnpmWorkspacePath)) {
    const content = readFileSync(pnpmWorkspacePath, "utf-8");
    if (!content.includes("modules/*")) {
      problems.push("pnpm-workspace.yaml packages does not include modules/*");
    }
    if (!/^\s+"?nuxt-module"?:/mu.test(content)) {
      problems.push("pnpm-workspace.yaml does not define catalogs.nuxt-module");
    }
  } else {
    problems.push("pnpm-workspace.yaml is missing");
  }

  const okDetail = evalCase.usesMoon
    ? "Existing monorepo wired generator.templates, modules/* and catalogs.nuxt-module"
    : "Plain pnpm monorepo wired modules/* and catalogs.nuxt-module without moon";
  return {
    detail: problems.length === 0 ? okDetail : problems.join("; "),
    name: "workspace-wiring",
    passed: problems.length === 0,
  };
}

function checkFeatureImplementation(
  sandboxDir: string,
  evalCase: EvalCase
): CheckResult {
  const moduleDir = path.join(sandboxDir, "modules", evalCase.moduleName);
  const problems: string[] = [];

  const moduleFile = path.join(moduleDir, "src/module.ts");
  if (existsSync(moduleFile)) {
    const content = readFileSync(moduleFile, "utf-8");
    if (!new RegExp(`\\b${evalCase.optionName}\\s*:`, "u").test(content)) {
      problems.push(
        `src/module.ts does not define option "${evalCase.optionName}"`
      );
    }
    if (!content.includes(evalCase.defaultOptionValue)) {
      problems.push(
        `src/module.ts does not set default "${evalCase.defaultOptionValue}"`
      );
    }
  } else {
    problems.push("src/module.ts is missing");
  }

  const componentDir = path.join(moduleDir, "src/runtime/components");
  const vueFiles = listFiles(componentDir).filter((file) =>
    file.endsWith(".vue")
  );
  const prefix = evalCase.moduleName
    .split("-")
    .map((part) => (part[0]?.toUpperCase() ?? "") + part.slice(1))
    .join("");
  const expectedBase = evalCase.componentName
    .replace(new RegExp(`^${prefix}`, "u"), "")
    .toLowerCase();
  const targetComponent = vueFiles.find(
    (file) => path.basename(file, ".vue").toLowerCase() === expectedBase
  );
  if (targetComponent === undefined) {
    problems.push(
      `expected component file for <${evalCase.componentName}> (e.g. ${expectedBase}.vue) in src/runtime/components`
    );
  } else {
    const source = readFileSync(
      path.join(componentDir, targetComponent),
      "utf-8"
    );
    const scriptTag = /<script\b[^>]*>/u.exec(source)?.[0] ?? "";
    if (!(
      /\bsetup\b/u.test(scriptTag) &&
      /\bvapor\b/u.test(scriptTag) &&
      /lang=["']ts["']/u.test(scriptTag)
    )) {
      problems.push(
        `${targetComponent} must use <script setup vapor lang="ts">`
      );
    }
  }

  const testDir = path.join(moduleDir, "test");
  const testFiles = listFiles(testDir).filter((file) =>
    file.endsWith(".test.ts")
  );
  const fixtureFiles = listFiles(path.join(testDir, "fixtures"));
  const usesComponentInFixture = fixtureFiles.some((file) =>
    readFileSync(path.join(testDir, "fixtures", file), "utf-8").includes(
      evalCase.componentName
    )
  );
  if (!usesComponentInFixture) {
    problems.push(`no test fixture renders <${evalCase.componentName}>`);
  }
  if (testFiles.length === 0) {
    problems.push("no *.test.ts files found in test/");
  }

  return {
    detail:
      problems.length === 0
        ? `Option "${evalCase.optionName}", Vapor component ${evalCase.componentName}, and fixture test are present`
        : problems.join("; "),
    name: "feature-implementation",
    passed: problems.length === 0,
  };
}

function runPnpmScriptsCheck(
  sandboxDir: string,
  name: string,
  filter: string | undefined,
  scripts: readonly string[]
): CheckResult {
  for (const script of scripts) {
    const args =
      filter === undefined
        ? ["run", script]
        : ["--filter", filter, "run", script];
    const result = spawnSync("pnpm", args, {
      cwd: sandboxDir,
      encoding: "utf-8",
      env: cleanEnv(),
      maxBuffer: 20 * 1024 * 1024,
    });
    if (result.status !== 0) {
      const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
      const tail = output.split("\n").slice(-20).join("\n");
      return {
        detail: `pnpm ${args.join(" ")} failed (exit ${String(result.status)}):\n${tail}`,
        name,
        passed: false,
      };
    }
  }
  const label =
    filter === undefined
      ? `pnpm run (${scripts.join(", ")})`
      : `pnpm --filter ${filter} run (${scripts.join(", ")})`;
  return {
    detail: `${label} passed`,
    name,
    passed: true,
  };
}

function runMoonCheck(
  sandboxDir: string,
  name: string,
  targets: readonly string[]
): CheckResult {
  const result = spawnSync("moon", ["run", ...targets], {
    cwd: sandboxDir,
    encoding: "utf-8",
    env: cleanEnv(),
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.status === 0) {
    return {
      detail: `moon run ${targets.join(" ")} passed`,
      name,
      passed: true,
    };
  }
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
  const tail = output.split("\n").slice(-20).join("\n");
  return {
    detail: `moon run ${targets.join(" ")} failed (exit ${String(result.status)}):\n${tail}`,
    name,
    passed: false,
  };
}

function resolveGradedRoot(sandboxDir: string, evalCase: EvalCase): string {
  const directModule = path.join(sandboxDir, "modules", evalCase.moduleName);
  if (existsSync(directModule)) {
    return sandboxDir;
  }
  // Agents following AGENTS.md may create their module inside `.worktrees/<branch>`.
  const worktreesDir = path.join(sandboxDir, ".worktrees");
  if (!existsSync(worktreesDir)) {
    return sandboxDir;
  }
  const matches = readdirSync(worktreesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(worktreesDir, entry.name))
    .filter((worktreePath) =>
      existsSync(path.join(worktreePath, "modules", evalCase.moduleName))
    );
  return matches.length === 1 && matches[0] !== undefined
    ? matches[0]
    : sandboxDir;
}

export function gradeSandbox(
  sandboxDir: string,
  evalCase: EvalCase,
  options: GradeOptions = {}
): GradeResult {
  const gradedRoot = resolveGradedRoot(sandboxDir, evalCase);
  const checks: CheckResult[] = [
    checkModuleLayout(gradedRoot, evalCase),
    checkRootCleanliness(gradedRoot, evalCase),
    checkWorkspaceWiring(gradedRoot, evalCase),
    checkPackageContract(gradedRoot, evalCase),
    checkFeatureImplementation(gradedRoot, evalCase),
  ];

  if (options.runCommands ?? true) {
    const id = evalCase.moduleName;
    if (evalCase.usesMoon) {
      const moduleTargets = [
        `${id}:prepare`,
        `${id}:format-check`,
        `${id}:lint`,
        `${id}:typecheck`,
        `${id}:test`,
        ...(evalCase.publish ? [`${id}:build`] : []),
      ];
      checks.push(runMoonCheck(gradedRoot, "module-checks", moduleTargets));
    } else {
      const pkg = readPackageManifest(
        path.join(gradedRoot, "modules", id, "package.json")
      );
      const scriptNames = new Set(pkg?.scripts.map(([name]) => name));
      const formatScript = scriptNames.has("format:check")
        ? "format:check"
        : "format-check";
      const scripts = [
        "prepare",
        formatScript,
        "lint",
        "typecheck",
        "test",
        ...(evalCase.publish ? ["build"] : []),
      ];
      checks.push(
        runPnpmScriptsCheck(
          gradedRoot,
          "module-checks",
          evalCase.packageName,
          scripts
        )
      );
    }

    if (evalCase.publish) {
      const distModule = path.join(
        gradedRoot,
        "modules",
        id,
        "dist/module.mjs"
      );
      const distTypes = path.join(
        gradedRoot,
        "modules",
        id,
        "dist/types.d.mts"
      );
      const built = existsSync(distModule) && existsSync(distTypes);
      checks.push({
        detail: built
          ? "dist/module.mjs and dist/types.d.mts exist after build"
          : "dist/module.mjs or dist/types.d.mts missing after build",
        name: "build-artifacts",
        passed: built,
      });
    }

    checks.push(
      evalCase.usesMoon
        ? runMoonCheck(
            gradedRoot,
            "existing-repo-checks",
            evalCase.existingChecks
          )
        : runPnpmScriptsCheck(
            gradedRoot,
            "existing-repo-checks",
            undefined,
            evalCase.existingChecks
          )
    );
  }

  return {
    caseId: evalCase.id,
    checks,
    passed: checks.every((check) => check.passed),
  };
}
