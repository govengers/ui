<script setup lang="ts">
// Below the name in a row: what they want from you, and where that stands.
import type { Row } from './lines'

defineProps<{ row: Row }>()
</script>

<template>
  <span class="wants" :data-quiet="'place' in row.sign || undefined" :data-alone="row.about === '' && row.draft === undefined || undefined">{{ row.wants }}</span>
  <span v-if="row.about" class="about">{{ row.about }}</span>
  <span v-if="row.draft" class="about">{{ row.draft }}</span>
</template>

<style scoped>
.wants { display: -webkit-box; overflow: hidden; color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: 1.4; white-space: normal; text-wrap: pretty; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.wants[data-quiet] { color: var(--ui-ink-2); -webkit-line-clamp: 1; line-clamp: 1; }
/* Nothing stands below it: the room is its own. */
.wants[data-alone] { -webkit-line-clamp: 3; line-clamp: 3; }
.about { display: block; overflow: hidden; margin-block-start: var(--ui-space-1); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); text-overflow: ellipsis; white-space: nowrap; }
</style>
