<script setup lang="ts">
const { $exampleGreet } = useNuxtApp();
const { data } = await useFetch("/api/example/greeting", { query: { name: "playground" } });
</script>

<template>
  <main>
    <ExampleGreeting name="playground" />
    <p>{{ $exampleGreet("plugin") }}</p>
    <p>{{ data?.message }}</p>
  </main>
</template>
