import { defineNuxtPlugin } from "#app";

import { useGreeting } from "./composables/use-greeting";

/** Provides `$exampleGreet`, so templates and plugins can greet without importing the composable. */
export default defineNuxtPlugin(() => {
  const { greet } = useGreeting();
  return { provide: { exampleGreet: greet } };
});
