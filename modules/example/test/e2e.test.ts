import { fileURLToPath } from "node:url";

import { $fetch, setup } from "@nuxt/test-utils/e2e";
import { describe, expect, it } from "vite-plus/test";

describe("the example module in a Nuxt app", async () => {
  await setup({
    rootDir: fileURLToPath(new URL("fixtures/basic", import.meta.url)),
  });

  it("server-renders the Vapor component with the configured greeting", async () => {
    const html = await $fetch<string>("/");
    expect(html).toContain('class="example-greeting"');
    expect(html).toContain("Bonjour, fixture!");
  });

  it("provides the plugin helper with the configured greeting", async () => {
    const html = await $fetch<string>("/");
    expect(html).toContain("Bonjour, plugin!");
  });

  it("answers the server route with the configured greeting", async () => {
    await expect(
      $fetch("/api/example/greeting", { query: { name: "test" } })
    ).resolves.toStrictEqual({
      message: "Bonjour, test!",
    });
  });
});
