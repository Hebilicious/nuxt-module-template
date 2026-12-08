# @hebilicious/nuxt-example

An example Nuxt module, rendered from the nuxt-module template. It adds:

- `useGreeting()`, auto-imported: `greet(name)` answers with the configured greeting.
- `<ExampleGreeting name="…" />`, a Vue Vapor component.
- `GET /api/example/greeting?name=…`, answering `{ message }`.
- `$exampleGreet(name)` on the Nuxt app.

## Use it

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["@hebilicious/nuxt-example"],
  example: { greeting: "Bonjour" },
});
```

| Option | Default | What it does |
| --- | --- | --- |
| `greeting` | `"Hello"` | The greeting `useGreeting()`, the component and the server route answer with |

Components use Vue Vapor, so the app needs Vue 3.6.
