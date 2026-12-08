<script setup lang="ts">
const { $exampleGreet } = useNuxtApp();
</script>

<template>
  <main>
    <ExampleGreeting name="fixture" />
    <p class="plugin-greeting">{{ $exampleGreet("plugin") }}</p>
  </main>
</template>
