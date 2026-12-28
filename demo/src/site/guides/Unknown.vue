<script setup lang="ts">
// An address below /looks or /patterns that leads nowhere: what there is, to go on from.
import { RouterLink } from 'vue-router'

defineProps<{ title: string; links: { to: string; label: string; line: string }[] }>()
</script>

<template>
  <article class="unknown">
    <h1>{{ title }}</h1>
    <p>These are here:</p>
    <ul><li v-for="link in links" :key="link.to"><RouterLink :to="link.to">{{ link.label }}</RouterLink><span>{{ link.line }}</span></li></ul>
  </article>
</template>

<style scoped>
.unknown { display: grid; gap: var(--ui-space-4); max-width: var(--ui-content-max); }
h1 { font-size: var(--ui-text-2xl); overflow-wrap: anywhere; }
ul { display: grid; gap: var(--ui-space-3); margin: 0; padding: 0; list-style: none; }
li { display: grid; }
li a { width: fit-content; font-weight: var(--ui-weight-semibold); }
li span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (pointer: coarse) { li a { padding-block: var(--ui-space-2); } }
</style>
