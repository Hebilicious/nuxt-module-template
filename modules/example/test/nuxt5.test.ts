import { fileURLToPath } from "node:url";

import { $fetch, setup } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vite-plus/test";

describe("the example module under Nuxt 5 compatibility mode", async () => {
  await setup({
    nuxtConfig: {
      future: { compatibilityVersion: 5 },
    },
    rootDir: fileURLToPath(new URL("fixtures/basic", import.meta.url)),
  });

  it("server-renders the Vapor component and plugin helper", async () => {
    const html = await $fetch<string>("/");
    expect(html).toContain('class="example-greeting"');
    expect(html).toContain("Bonjour, fixture!");
    expect(html).toContain("Bonjour, plugin!");
  });

  it("answers the portable nuxt/server route", async () => {
    await expect(
      $fetch("/api/example/greeting", { query: { name: "nuxt5" } })
    ).resolves.toStrictEqual({
      message: "Bonjour, nuxt5!",
    });
  });
});
