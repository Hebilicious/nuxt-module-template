import { defineNuxtConfig } from "nuxt/config";

import exampleModule from "../src/module.ts";

export default defineNuxtConfig({
  compatibilityDate: "latest",
  devtools: { enabled: true },
  example: { greeting: "Hello from the playground" },
  modules: [exampleModule],
});
