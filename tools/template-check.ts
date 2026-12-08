/**
 * Renders the nuxt-module template the way a consumer would, with `moon generate`, and fails when:
 *
 * - the published render differs from the committed `modules/example`, which is what CI proves; or
 * - the unpublished render's `package.json` is not valid JSON or still points at `dist`.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
// moon reads `--to` relative to the working directory even when it is absolute, so the scratch path stays relative.
const scratch = path.join(".tmp", `template-check-${process.pid}`);
const example = path.join(root, "modules", "example");
const generated = new Set([
  ".data",
  ".nuxt",
  ".output",
  "dist",
  "node_modules",
]);

const exampleArgs = [
  "--name",
  "example",
  "--package",
  "@hebilicious/nuxt-example",
  "--description",
  "An example Nuxt module, rendered from the nuxt-module template.",
];

function render(destination: string, args: readonly string[]): void {
  execFileSync(
    "moon",
    [
      "generate",
      "nuxt-module",
      "--to",
      destination,
      "--defaults",
      "--force",
      "--",
      ...args,
    ],
    { cwd: root, stdio: "ignore" }
  );
}

function files(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(directory, path.join(entry.parentPath, entry.name))
    )
    .filter(
      (file) => !file.split("/").some((segment) => generated.has(segment))
    )
    .toSorted();
}

function differences(expected: string, actual: string): string[] {
  const expectedFiles = files(expected);
  const actualFiles = new Set(files(actual));
  const problems = expectedFiles
    .filter((file) => !actualFiles.has(file))
    .map(
      (file) =>
        `${file}: rendered by the template but missing from modules/example`
    );
  for (const file of actualFiles) {
    if (!expectedFiles.includes(file)) {
      problems.push(
        `${file}: in modules/example but not rendered by the template`
      );
    } else if (
      readFileSync(path.join(expected, file), "utf-8") !==
      readFileSync(path.join(actual, file), "utf-8")
    ) {
      problems.push(`${file}: differs from the template's render`);
    }
  }
  return problems;
}

function unpublishedProblems(directory: string): string[] {
  const problems: string[] = [];
  const text = readFileSync(path.join(directory, "package.json"), "utf-8");
  try {
    JSON.parse(text);
  } catch {
    problems.push("package.json: the unpublished render is not valid JSON");
  }
  if (text.includes("dist/")) {
    problems.push("package.json: the unpublished render still points at dist");
  }
  const formattedPackageJson = execFileSync(
    "pnpm",
    ["exec", "oxfmt", "--stdin-filepath", "package.json"],
    { cwd: root, encoding: "utf-8", input: text }
  );
  if (formattedPackageJson !== text) {
    problems.push(
      "package.json: the unpublished render is not formatted according to oxfmt"
    );
  }
  const moonConfig = readFileSync(path.join(directory, "moon.yml"), "utf-8");
  if (/^\s+build:/mu.test(moonConfig)) {
    problems.push(
      "moon.yml: the unpublished render still defines a build task"
    );
  }
  if (existsSync(path.join(directory, "tsdown.config.ts"))) {
    problems.push(
      "tsdown.config.ts: the unpublished render should not include tsdown.config.ts"
    );
  }
  return problems;
}

mkdirSync(path.join(root, scratch), { recursive: true });
try {
  render(path.join(scratch, "published"), [...exampleArgs, "--publish"]);
  render(path.join(scratch, "unpublished"), [...exampleArgs, "--no-publish"]);
  const problems = [
    ...differences(path.join(root, scratch, "published"), example),
    ...unpublishedProblems(path.join(root, scratch, "unpublished")),
  ];
  if (problems.length > 0) {
    process.stderr.write(
      `The nuxt-module template and modules/example disagree. Change both, then run moon run app:template-check.\n${problems.map((problem) => `  ${problem}`).join("\n")}\n`
    );
    process.exitCode = 1;
  }
} finally {
  rmSync(path.join(root, scratch), { force: true, recursive: true });
}
