<script setup lang="ts">
// LedTo: says where a link of an example leads. The page it names belongs to the application the
// example was cut from, so nothing opens, and a press without an answer reads as a broken link.
defineProps<{ to: string | undefined; /** Nothing of the site is around the example: a box at the foot of the window, in sight wherever the link stands. */ alone?: boolean }>()
</script>

<template>
  <p class="led" :data-alone="alone || undefined" role="status"><template v-if="to === '/'">In your application this link opens the page it names.</template><template v-else-if="to">In your application this link opens <code>{{ to }}</code>.</template></p>
</template>

<style scoped>
.led { font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.led[data-alone]:not(:empty) { position: sticky; inset-block-end: var(--ui-space-4); z-index: var(--ui-z-sticky); width: fit-content; padding: var(--ui-space-2) var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); }
</style>
