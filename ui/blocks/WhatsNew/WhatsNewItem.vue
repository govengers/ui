<script setup lang="ts">
// One change, as it was written, whom it is for when it is not for everybody, and the link to the place
// where it can be seen.
import { RouterLink } from 'vue-router'
import type { ChangeLead } from '../../changelog'

defineProps<{ text: string; audience?: string | undefined; lead?: ChangeLead | undefined }>()
const emit = defineEmits<{ follow: [] }>()
/** One that is opened in another tab leaves the notes as they are. */
function onClick(event: MouseEvent): void {
  if (!event.metaKey && !event.ctrlKey && !event.shiftKey) emit('follow')
}
</script>

<template>
  <li class="ui-whats-new-item">
    <strong v-if="audience" class="ui-whats-new-item__audience">{{ audience }}: </strong>{{ text }}
    <a v-if="lead && /^https?:/.test(lead.to)" class="ui-whats-new-item__lead" :href="lead.to" target="_blank" rel="noopener">{{ lead.label }}</a>
    <RouterLink v-else-if="lead" class="ui-whats-new-item__lead" :to="lead.to" @click="onClick">{{ lead.label }}</RouterLink>
  </li>
</template>

<style scoped>
/* The link stays in one piece, on the next line where this one has no room; longer than a line it breaks. */
.ui-whats-new-item__audience { font-weight: var(--ui-weight-semibold); }
.ui-whats-new-item__lead { position: relative; display: inline-block; max-width: 100%; font-weight: var(--ui-weight-medium); }
/* A finger needs more than the height of a line; the lines stay as they are. */
@media (pointer: coarse) { .ui-whats-new-item__lead::after { content: ""; position: absolute; inset: calc((1lh - var(--ui-touch-min)) / 2) calc(-1 * var(--ui-space-2)); } }
</style>
