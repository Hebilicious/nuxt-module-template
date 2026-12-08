import { defineNuxtConfig } from "nuxt/config";

import exampleModule from "../../../src/module";

export default defineNuxtConfig({
  compatibilityDate: "latest",
  example: { greeting: "Bonjour" },
  modules: [exampleModule],
});
