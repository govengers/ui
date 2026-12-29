<script setup lang="ts">
// The marks beside the names on the letterheads, drawn here: a few lines each, in the sender's ink.
import type { Livery } from './livery'

defineProps<{ name: Livery['mark'] }>()
</script>

<template>
  <svg v-if="name !== 'none'" class="mark" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true">
    <template v-if="name === 'rotor'">
      <path d="M24 3 42 13.5v21L24 45 6 34.5v-21Z" /><path d="M24 24V9.5M24 24l12.6 7.2M24 24 11.4 31.2" /><circle cx="24" cy="24" r="4.5" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'forks'"><path d="M8 4v34h32M8 14h13v14h19M30 38v6M14 38v6" stroke-width="6" /></template>
    <template v-else-if="name === 'wave'"><path d="M3 15c7-8 14-8 21 0s14 8 21 0M3 26c7-8 14-8 21 0s14 8 21 0M3 37c7-8 14-8 21 0s14 8 21 0" /></template>
    <template v-else-if="name === 'gauge'"><circle cx="24" cy="24" r="20" /><path d="M24 24 34 14M10 31h5M33 31h5M24 8v5" /></template>
    <template v-else-if="name === 'gable'"><path d="M5 44V19L24 5l19 14v25M16 44V28h16v16M3 44h42" stroke-width="3" /></template>
    <template v-else-if="name === 'cone'"><path d="M13 22h22L24 45Z" fill="currentColor" stroke-linejoin="round" /><circle cx="24" cy="13.5" r="10" fill="currentColor" stroke="none" opacity=".55" /></template>
    <template v-else-if="name === 'crest'"><path d="M7 6h34v19c0 10-7 16-17 20C14 41 7 35 7 25Z" stroke-width="3" /><path d="M7 19h34M24 19v26M14 12.5h.1M24 12.5h.1M34 12.5h.1" stroke-width="3" stroke-linecap="round" /></template>
    <template v-else-if="name === 'lock'"><path d="M24 4v40M4 24h40M10 10l28 28M38 10 10 38" stroke-width="2.5" /><circle cx="24" cy="24" r="10" fill="currentColor" stroke="none" /></template>
    <template v-else><path d="M4 8v36M44 8v36M4 20h40M4 34h40" /><path d="M11 9.5h11V17H11ZM11 23.5h7V31h-7ZM27 23.5h10V31H27Z" fill="currentColor" stroke="none" /></template>
  </svg>
</template>

<style scoped>
.mark { block-size: 1em; inline-size: 1em; flex-shrink: 0; }
</style>
