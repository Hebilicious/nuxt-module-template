<script setup lang="ts">
const { data } = await useFetch("/api/example/greeting", { query: { name: "playground" } });
</script>

<template>
  <main>
    <ExampleGreeting name="playground" />
    <p>{{ data?.message }}</p>
  </main>
</template>
