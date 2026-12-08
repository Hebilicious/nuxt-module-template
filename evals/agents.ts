import { spawn } from "node:child_process";
import { once } from "node:events";
import { createWriteStream, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { cleanEnv } from "./env.ts";

export type AgentName = "claude" | "codex" | "agy" | "dsh" | "muse";

export interface AgentRunOptions {
  readonly agent: AgentName;
  readonly model: string | undefined;
  readonly effort: string | undefined;
  readonly prompt: string;
  readonly cwd: string;
  readonly outDir: string;
  readonly timeoutMs: number;
}

export interface AgentRunResult {
  readonly agent: AgentName;
  readonly command: readonly string[];
  readonly exitCode: number | null;
  readonly timedOut: boolean;
  readonly durationMs: number;
  readonly transcriptPath: string;
  readonly stderrPath: string;
}

const DENIED_CLAUDE_TOOLS = [
  "Task",
  "Workflow",
  "EnterWorktree",
  "ExitWorktree",
  "CronCreate",
  "RemoteTrigger",
  "ScheduleWakeup",
  "SendMessage",
  "PushNotification",
].join(",");

function hasText(value: string | undefined): value is string {
  return value !== undefined && value.length > 0;
}

export function buildAgentCommand(
  options: Pick<AgentRunOptions, "agent" | "model" | "effort" | "prompt">
): readonly string[] {
  if (options.agent === "claude") {
    const home = os.homedir();
    const userInstructions = [
      path.join(home, ".claude", "CLAUDE.md"),
      path.join(home, ".agents", "AGENTS.md"),
    ];
    const args = [
      "claude",
      "-p",
      options.prompt,
      "--output-format",
      "stream-json",
      "--verbose",
      "--setting-sources",
      "project,local",
      "--settings",
      JSON.stringify({
        autoMemoryEnabled: false,
        claudeMdExcludes: userInstructions,
      }),
      "--permission-mode",
      "bypassPermissions",
      "--disable-slash-commands",
      "--no-session-persistence",
      "--disallowedTools",
      DENIED_CLAUDE_TOOLS,
      "--strict-mcp-config",
    ];
    if (hasText(options.model)) {
      args.push("--model", options.model);
    }
    if (hasText(options.effort)) {
      args.push("--effort", options.effort);
    }
    return args;
  }

  if (options.agent === "codex") {
    const args = [
      "codex",
      "exec",
      "--dangerously-bypass-approvals-and-sandbox",
      "--json",
    ];
    if (hasText(options.model)) {
      args.push("-m", options.model);
    }
    if (hasText(options.effort)) {
      args.push("-c", `model_reasoning_effort="${options.effort}"`);
    }
    args.push(options.prompt);
    return args;
  }

  if (options.agent === "dsh") {
    return [
      "dsh",
      "--profile",
      "headless",
      "--json",
      "--permission-mode",
      "danger-full-access",
      "--approval-policy",
      "never",
      options.prompt,
    ];
  }

  if (options.agent === "muse") {
    const args = [
      "muse",
      "exec",
      "--json",
      "--yolo",
      "--no-foreign-personal-context",
      "--no-session-log",
      "--disable-request-user-input",
    ];
    if (hasText(options.model)) {
      args.push("--model", options.model);
    }
    if (hasText(options.effort)) {
      args.push("--reasoning-effort", options.effort);
    }
    args.push(options.prompt);
    return args;
  }

  const args = [
    "agy",
    "--print",
    options.prompt,
    "--output-format",
    "stream-json",
    "--dangerously-skip-permissions",
    "--disable-slash-commands",
  ];
  if (hasText(options.model)) {
    args.push("--model", options.model);
  }
  if (hasText(options.effort)) {
    args.push("--effort", options.effort);
  }
  return args;
}

export async function runAgent(
  options: AgentRunOptions
): Promise<AgentRunResult> {
  mkdirSync(options.outDir, { recursive: true });
  const transcriptPath = path.join(options.outDir, "transcript.jsonl");
  const stderrPath = path.join(options.outDir, "stderr.log");
  const command = buildAgentCommand(options);
  const [executable, ...args] = command;
  if (!hasText(executable)) {
    throw new Error("Agent command is empty");
  }

  const startedAt = Date.now();
  const stdoutStream = createWriteStream(transcriptPath);
  const stderrStream = createWriteStream(stderrPath);

  const env = cleanEnv({
    DO_NOT_TRACK: "1",
    TERM: "dumb",
  });

  const child = spawn(executable, args, {
    cwd: options.cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill("SIGTERM");
  }, options.timeoutMs);

  child.stdout.pipe(stdoutStream);
  child.stderr.pipe(stderrStream);

  try {
    await once(child, "close");
    return {
      agent: options.agent,
      command,
      durationMs: Date.now() - startedAt,
      exitCode: child.exitCode,
      stderrPath,
      timedOut,
      transcriptPath,
    };
  } finally {
    clearTimeout(timer);
    stdoutStream.end();
    stderrStream.end();
  }
}
