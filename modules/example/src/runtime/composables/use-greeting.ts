import { useRuntimeConfig } from "#app";

/** Greets a name with the greeting configured under `example.greeting`. */
export function useGreeting() {
  const { greeting } = useRuntimeConfig().public.example;
  const greet = (name: string) => `${greeting}, ${name}!`;
  return { greet, greeting };
}
