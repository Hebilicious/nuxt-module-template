/**
 * Runs live agent evaluations proving an agent can create and extend a Nuxt module:
 *
 * - `fresh-repo`: from a fresh copy of this repository
 * - `existing-monorepo`: inside an existing non-Nuxt moon + pnpm TypeScript 7 monorepo
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import type { AgentName, AgentRunResult } from "./agents.ts";
import { runAgent } from "./agents.ts";
import type { EvalCase } from "./cases.ts";
import { selectCases } from "./cases.ts";
import type { GradeResult } from "./grader.ts";
import { gradeSandbox } from "./grader.ts";
import { seedSandbox } from "./sandbox.ts";

interface CaseReport {
  readonly caseId: EvalCase["id"];
  readonly title: string;
  readonly passed: boolean;
  readonly agentRun: AgentRunResult;
  readonly grade: GradeResult;
}

interface RunConfig {
  readonly agent: AgentName;
  readonly model: string | undefined;
  readonly effort: string | undefined;
  readonly templateLocator: string;
  readonly outDir: string;
  readonly keepSandboxes: boolean;
  readonly timeoutMs: number;
}

const DEFAULT_TIMEOUT_MS = 20 * 60 * 1000;
const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function parseAgentName(value: string): AgentName {
  if (
    value === "claude" ||
    value === "codex" ||
    value === "agy" ||
    value === "dsh" ||
    value === "muse"
  ) {
    return value;
  }
  throw new Error(
    `Unknown --agent "${value}". Expected one of: claude, codex, agy, dsh, muse`
  );
}

function defaultTemplateRef(repoRoot: string): string {
  try {
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: repoRoot,
      encoding: "utf-8",
    }).trim();
    if (branch.length > 0 && branch !== "HEAD") {
      return branch;
    }
  } catch {
    // Fall back to main when git metadata is unavailable.
  }
  return "main";
}

function formatModelSuffix(model: string | undefined): string {
  return model !== undefined && model.length > 0 ? ` (\`${model}\`)` : "";
}

function renderSummary(
  reports: readonly CaseReport[],
  config: RunConfig
): string {
  const lines = [
    "# Nuxt module template eval summary",
    "",
    `- **Agent**: \`${config.agent}\`${formatModelSuffix(config.model)}`,
    `- **Template locator**: \`${config.templateLocator}\``,
    "",
    "| Case | Result | Duration | Checks |",
    "| --- | --- | --- | --- |",
  ];
  for (const report of reports) {
    const passedCount = report.grade.checks.filter(
      (check) => check.passed
    ).length;
    const totalCount = report.grade.checks.length;
    const seconds = (report.agentRun.durationMs / 1000).toFixed(1);
    lines.push(
      `| \`${report.caseId}\` | ${report.passed ? "PASS" : "FAIL"} | ${seconds}s | ${passedCount}/${totalCount} |`
    );
  }
  for (const report of reports) {
    lines.push("", `## \`${report.caseId}\` — ${report.title}`, "");
    for (const check of report.grade.checks) {
      lines.push(
        `- [${check.passed ? "x" : " "}] **${check.name}**: ${check.detail}`
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

async function runSingleCase(
  evalCase: EvalCase,
  config: RunConfig
): Promise<CaseReport> {
  const caseOutDir = path.join(config.outDir, evalCase.id);
  mkdirSync(caseOutDir, { recursive: true });
  // Keep sandboxes outside this repository so parent git, moon, pnpm and oxlint configs cannot leak in.
  const sandboxParent = mkdtempSync(
    path.join(os.tmpdir(), `nuxt-module-eval-${evalCase.id}-`)
  );
  const sandboxDir = path.join(sandboxParent, "repo");
  process.stdout.write(`[eval] Seeding ${evalCase.id} in ${sandboxDir}\n`);
  seedSandbox({
    caseId: evalCase.id,
    destination: sandboxDir,
    repoRoot: REPO_ROOT,
  });

  const modelLabel =
    config.model !== undefined && config.model.length > 0
      ? ` (${config.model})`
      : "";
  process.stdout.write(
    `[eval] Running ${config.agent}${modelLabel} on ${evalCase.id}\n`
  );
  const agentRun = await runAgent({
    agent: config.agent,
    cwd: sandboxDir,
    effort: config.effort,
    model: config.model,
    outDir: caseOutDir,
    prompt: evalCase.prompt(config.templateLocator),
    timeoutMs: config.timeoutMs,
  });

  process.stdout.write(`[eval] Grading ${evalCase.id}\n`);
  const grade = gradeSandbox(sandboxDir, evalCase);
  if (config.keepSandboxes) {
    process.stdout.write(`[eval] Kept sandbox at ${sandboxDir}\n`);
  } else {
    rmSync(sandboxParent, { force: true, recursive: true });
  }
  return {
    agentRun,
    caseId: evalCase.id,
    grade,
    passed: !agentRun.timedOut && grade.passed,
    title: evalCase.title,
  };
}

async function runCasesSequentially(
  remaining: readonly EvalCase[],
  config: RunConfig,
  collected: readonly CaseReport[] = []
): Promise<readonly CaseReport[]> {
  const [next, ...rest] = remaining;
  if (next === undefined) {
    return collected;
  }
  const report = await runSingleCase(next, config);
  return await runCasesSequentially(rest, config, [...collected, report]);
}

async function main(): Promise<void> {
  const parsed = parseArgs({
    options: {
      agent: { default: "claude", type: "string" },
      case: { multiple: true, type: "string" },
      effort: { type: "string" },
      "keep-sandboxes": { default: false, type: "boolean" },
      model: { type: "string" },
      out: { type: "string" },
      "template-ref": { type: "string" },
      "timeout-minutes": { default: "20", type: "string" },
    },
  });

  const agent = parseAgentName(parsed.values.agent);
  const cases = selectCases(parsed.values.case ?? []);
  const templateRef =
    parsed.values["template-ref"] ?? defaultTemplateRef(REPO_ROOT);
  const templateLocator = `git://github.com/Hebilicious/nuxt-module-template#${templateRef}`;
  const timeoutMinutes = Number(parsed.values["timeout-minutes"]);
  const timeoutMs =
    Number.isFinite(timeoutMinutes) && timeoutMinutes > 0
      ? timeoutMinutes * 60 * 1000
      : DEFAULT_TIMEOUT_MS;

  const timestamp = new Date().toISOString().replaceAll(/[:.]/gu, "-");
  const outDir = path.resolve(
    REPO_ROOT,
    parsed.values.out ?? path.join(".tmp", `eval-${timestamp}`)
  );
  mkdirSync(outDir, { recursive: true });

  const config: RunConfig = {
    agent,
    effort: parsed.values.effort,
    keepSandboxes: parsed.values["keep-sandboxes"],
    model: parsed.values.model,
    outDir,
    templateLocator,
    timeoutMs,
  };

  const reports = await runCasesSequentially(cases, config);
  const summary = renderSummary(reports, config);
  writeFileSync(
    path.join(outDir, "results.json"),
    `${JSON.stringify(reports, null, 2)}\n`,
    "utf-8"
  );
  writeFileSync(path.join(outDir, "summary.md"), summary, "utf-8");
  process.stdout.write(`\n${summary}\nResults written to ${outDir}\n`);

  if (reports.some((report) => !report.passed)) {
    process.exitCode = 1;
  }
}

await main();
