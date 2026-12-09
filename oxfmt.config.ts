import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

/** Ultracite's formatter settings. vize formats the Vue files, so oxfmt leaves them alone, as it leaves generated Nuxt state, moon configs and the template files moon renders. */
export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    "**/moon.yml",
    ".moon/**/*.yml",
    ".artifacts/**",
    ".tmp/**",
    ".worktrees/**",
    "**/.nuxt/**",
    "**/.output/**",
    "**/.vize/**",
    "**/dist/**",
    "**/node_modules/**",
    "**/*.vue",
    "**/*.tera",
    ".release-please-manifest.json",
    "CHANGELOG.md",
    "pnpm-lock.yaml",
  ],
});
