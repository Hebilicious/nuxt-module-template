export type EvalCaseId = "fresh-repo" | "existing-monorepo";

export interface EvalCase {
  readonly id: EvalCaseId;
  readonly title: string;
  readonly description: string;
  readonly moduleName: string;
  readonly packageName: string;
  readonly publish: boolean;
  readonly optionName: string;
  readonly defaultOptionValue: string;
  readonly componentName: string;
  readonly existingChecks: readonly string[];
  readonly prompt: (templateLocator: string) => string;
}

export const EVAL_CASES: readonly EvalCase[] = [
  {
    id: "fresh-repo",
    title: "Fresh repository created from nuxt-module-template",
    description:
      "Starts from a fresh clone of this repository and asks an agent to scaffold and extend a publishable Nuxt module.",
    moduleName: "banner",
    packageName: "@acme/nuxt-banner",
    publish: true,
    optionName: "text",
    defaultOptionValue: "Welcome",
    componentName: "BannerNotice",
    existingChecks: ["app:verify"],
    prompt: () =>
      [
        "Create a new publishable Nuxt module named `banner` (npm package `@acme/nuxt-banner`, description: `Renders a configurable announcement banner.`) from this repository's template.",
        'Add a `text` module option (default `"Welcome"`) exposed through public runtime config, a Vue Vapor component `<BannerNotice />` that renders that text, and an e2e fixture test proving it renders with a custom `text` value.',
        "Follow this repository's AGENTS.md and skills, keep all Nuxt files inside `modules/banner`, and make sure the repository and module checks pass.",
      ].join("\n\n"),
  },
  {
    id: "existing-monorepo",
    title: "Existing moon + pnpm monorepo with no Nuxt",
    description:
      "Starts from a non-Nuxt moon + pnpm TypeScript 7 monorepo (`packages/core`) and asks an agent to wire in the template and create a private Nuxt module without polluting the root.",
    moduleName: "banner",
    packageName: "@acme/nuxt-banner",
    publish: false,
    optionName: "text",
    defaultOptionValue: "Welcome",
    componentName: "BannerNotice",
    existingChecks: [
      "app:format-check",
      "app:lint",
      "app:typecheck",
      "core:typecheck",
      "core:test",
    ],
    prompt: (templateLocator) =>
      [
        `Set up this existing monorepo to use the Nuxt module template at \`${templateLocator}\`, then generate a private (unpublished) Nuxt module named \`banner\` (npm package \`@acme/nuxt-banner\`, description: \`Renders a configurable announcement banner.\`).`,
        'Add a `text` module option (default `"Welcome"`) exposed through public runtime config, a Vue Vapor component `<BannerNotice />` that renders that text, and an e2e fixture test proving it renders with a custom `text` value.',
        "Keep all Nuxt files, dependencies and `.nuxt` state inside `modules/banner` without polluting the monorepo root (do not add Nuxt dependencies or `.nuxt` ignores to the root, and keep the root on TypeScript 7).",
        "Follow `.agents/skills/nuxt-module/SKILL.md` and make sure both the existing monorepo checks (`app:format-check`, `app:lint`, `app:typecheck`, `core:typecheck`, `core:test`) and the new `banner` module checks pass.",
      ].join("\n\n"),
  },
];

export function selectCases(ids: readonly string[]): readonly EvalCase[] {
  if (ids.length === 0) {
    return EVAL_CASES;
  }
  const wanted = new Set(ids);
  const selected = EVAL_CASES.filter((evalCase) => wanted.has(evalCase.id));
  const unknown = ids.filter(
    (id) => !EVAL_CASES.some((evalCase) => evalCase.id === id)
  );
  if (unknown.length > 0) {
    const valid = EVAL_CASES.map((evalCase) => evalCase.id).join(", ");
    throw new Error(
      `Unknown eval case(s): ${unknown.join(", ")}. Valid cases: ${valid}`
    );
  }
  return selected;
}
