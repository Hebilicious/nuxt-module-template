/**
 * Returns a clean child-process environment stripped of outer moon and Claude Code session variables, so nested
 * sandboxes never inherit the outer workspace root or task context when run through `moon run evals:run`.
 */
export function cleanEnv(
  overrides: Readonly<Record<string, string>> = {}
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (
      value === undefined ||
      key.startsWith("MOON_") ||
      key === "CLAUDECODE" ||
      key === "CLAUDE_CODE_ENTRYPOINT"
    ) {
      continue;
    }
    env[key] = value;
  }
  return {
    ...env,
    ...overrides,
  };
}
