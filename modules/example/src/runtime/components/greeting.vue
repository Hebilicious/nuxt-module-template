<script setup lang="ts" vapor>
import { useGreeting } from "../composables/use-greeting";

const { name } = defineProps<{ name: string }>();
const { greet } = useGreeting();
</script>

<template>
  <p class="example-greeting">{{ greet(name) }}</p>
</template>
