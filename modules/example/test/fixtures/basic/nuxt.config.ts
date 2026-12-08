import { defineNuxtConfig } from "nuxt/config";

import exampleModule from "../../../src/module.ts";

export default defineNuxtConfig({
  compatibilityDate: "latest",
  example: { greeting: "Bonjour" },
  modules: [exampleModule],
});
