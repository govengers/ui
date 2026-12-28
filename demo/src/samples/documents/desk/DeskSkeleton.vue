<script setup lang="ts">
// The desk before its rows are there: each thing in the size it will have.
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { Room } from '../parts/panes'

defineProps<{ room: Room }>()
</script>

<template>
  <div v-if="room !== 'medium'" class="rows"><div v-for="row in 7" :key="row" class="row"><Skeleton shape="rect" width="2.5rem" height="3.5rem" /><Skeleton :lines="3" /></div></div>
  <div v-if="room !== 'narrow'" class="mat"><div class="sheet"><Skeleton width="40%" /><Skeleton :lines="4" /><Skeleton :lines="7" /><Skeleton :lines="5" /></div></div>
  <div v-if="room !== 'narrow'" class="side"><Skeleton width="60%" /><Skeleton :lines="3" /><Skeleton :lines="5" /></div>
</template>

<style scoped>
.rows { overflow: hidden; padding: var(--ui-space-6) var(--ui-space-4); background: var(--ui-surface); }
.row { display: grid; grid-template-columns: 2.5rem minmax(0, 1fr); gap: var(--ui-space-3); padding-block: var(--ui-space-2); }
.mat { overflow: hidden; padding: calc(var(--ui-control-h) + var(--ui-space-3)) var(--ui-space-5) 0; background: var(--ui-sunk); }
.sheet { display: grid; align-content: start; gap: var(--ui-space-8); inline-size: min(100%, 794px); aspect-ratio: 210 / 297; margin-inline: auto; padding: 11% 10%; background: var(--ui-surface); }
.side { display: grid; align-content: start; gap: var(--ui-space-5); padding: var(--ui-space-4) var(--ui-space-5); background: var(--ui-surface); }
</style>
