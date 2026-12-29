<script setup lang="ts">
// A text with the words that were looked for set in full weight.
import { highlight } from '../../../../../ui/listbox'

defineProps<{ text: string; query: string }>()
</script>

<template>
  <template v-for="(run, index) in highlight(text, query)" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template>
</template>

<style scoped>
mark { background: none; color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
