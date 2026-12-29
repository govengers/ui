<script setup lang="ts">
// One change, as it was written, whom it is for when it is not for everybody, and the link to the place
// where it can be seen.
import { RouterLink } from 'vue-router'
import type { ChangeLead } from '../../releases'

defineProps<{ text: string; audience?: string | undefined; lead?: ChangeLead | undefined }>()
/** `elsewhere`: it opens in another tab, and the notes stay as they are. */
const emit = defineEmits<{ follow: [elsewhere: boolean] }>()
</script>

<template>
  <li class="ui-whats-new-item">
    <strong v-if="audience" class="ui-whats-new-item__audience">{{ audience }}: </strong><template v-if="text !== lead?.label">{{ text }}</template>
    <a v-if="lead && /^https?:/.test(lead.to)" class="ui-whats-new-item__lead" :href="lead.to" target="_blank" rel="noopener" @click="emit('follow', true)">{{ lead.label }}</a>
    <RouterLink v-else-if="lead" class="ui-whats-new-item__lead" :to="lead.to" @click="emit('follow', $event.metaKey || $event.ctrlKey || $event.shiftKey)">{{ lead.label }}</RouterLink>
  </li>
</template>

<style scoped>
/* The link stays in one piece, on the next line where this one has no room; longer than a line it breaks. */
.ui-whats-new-item__audience { font-weight: var(--ui-weight-semibold); }
.ui-whats-new-item__lead { display: inline-block; min-height: 1.5rem; max-width: 100%; font-weight: var(--ui-weight-medium); }
/* A finger needs more than the height of a line: there it has one of its own. */
@media (pointer: coarse) { .ui-whats-new-item__lead { display: flex; align-items: center; width: fit-content; min-height: var(--ui-touch-min); } }
</style>
