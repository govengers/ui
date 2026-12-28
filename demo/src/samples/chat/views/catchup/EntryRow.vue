<script setup lang="ts">
// A row of the start view on a phone, a link to the conversation. New is weight, not colour.
import { RouterLink, useRoute } from 'vue-router'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import EntryLines from './EntryLines.vue'
import type { Row } from './lines'

defineProps<{ row: Row; /** Its time stands elsewhere in the row. */ timeless?: boolean }>()
const emit = defineEmits<{ press: [] }>()
const route = useRoute()
</script>

<template>
  <RouterLink :to="{ query: { ...route.query, open: row.id } }" class="entry" :data-row="row.id" :data-new="row.unread || undefined" @click.capture.prevent.stop="emit('press')">
    <span class="sign" aria-hidden="true"><Avatar v-if="row.face" :name="row.face" size="sm" /><Icon v-else :name="row.icon!" /></span>
    <span class="name">{{ row.title }}</span>
    <time v-if="!timeless" class="time" :datetime="row.at">{{ row.end }}</time>
    <span class="lines"><EntryLines :row="row" /></span>
  </RouterLink>
</template>

<style scoped>
.entry { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr) auto; gap: var(--ui-space-1) var(--ui-space-3); align-items: baseline; min-width: 0; padding: var(--ui-space-3); border-radius: var(--ui-radius-control); color: inherit; text-decoration: none; line-height: var(--ui-leading-tight); }
.entry:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.sign { display: grid; place-items: center; grid-row: 1 / span 2; align-self: start; width: 1.75rem; height: 1.75rem; color: var(--ui-muted); }
.name { overflow: hidden; color: var(--ui-ink-2); text-overflow: ellipsis; white-space: nowrap; }
.entry[data-new] .name { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.time { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; white-space: nowrap; }
.lines { grid-column: 2 / -1; min-width: 0; color: var(--ui-muted); }
</style>
