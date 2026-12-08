import { defineHandler, getQuery, useRuntimeConfig } from "nuxt/server";

// BOUNDARY: a query value arrives as a string, a repeated parameter as an array, and an absent one as undefined; only
// a single string names someone.
function requestedName(value: unknown): string {
  return typeof value === "string" ? value : "world";
}

/** GET /api/example/greeting?name=… answers `{ message }` with the configured greeting. */
export default defineHandler((event) => {
  const { greeting } = useRuntimeConfig().public.example;
  return { message: `${greeting}, ${requestedName(getQuery(event).name)}!` };
});
