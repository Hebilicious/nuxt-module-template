import {
  addComponentsDir,
  addImportsDir,
  addPlugin,
  addServerHandler,
  createResolver,
  defineNuxtModule,
} from "@nuxt/kit";

export interface ModuleOptions {
  /** The greeting `useGreeting()` and `/api/example/greeting` answer with. */
  greeting: string;
}

declare module "nuxt/schema" {
  interface PublicRuntimeConfig {
    example: Pick<ModuleOptions, "greeting">;
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: "@hebilicious/nuxt-example",
    configKey: "example",
    compatibility: { nuxt: ">=4.7.0" },
  },
  defaults: {
    greeting: "Hello",
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);
    const resolve = (path: string) => resolver.resolve(path);

    nuxt.options.runtimeConfig.public.example = { greeting: options.greeting };

    // No file extensions: module-builder compiles `.ts` to `.js` in dist, and Nuxt resolves either.
    addPlugin(resolve("./runtime/plugin"));
    addImportsDir(resolve("./runtime/composables"));
    addComponentsDir({
      path: resolve("./runtime/components"),
      prefix: "Example",
    });
    addServerHandler({
      route: "/api/example/greeting",
      handler: { nuxt: resolve("./runtime/server/api/greeting.get") },
    });
  },
});
