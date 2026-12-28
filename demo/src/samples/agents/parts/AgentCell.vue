<script setup lang="ts">
// An agent in a table: its sign, a name, and under it what it is about. On a phone, where a second line of
// the row stands below, `under` lets that one begin where the name does.
import type { Agent } from '../model'
import AgentMark from './AgentMark.vue'

defineProps<{ agent?: Agent; title?: string; text?: string; under?: string }>()
</script>

<template>
  <span v-if="agent" class="cell"><AgentMark :agent="agent" /><span class="words"><strong>{{ title ?? agent.name }}</strong><span v-if="text">{{ text }}</span></span></span>
  <span v-else class="under">{{ under }}</span>
</template>

<style scoped>
.cell { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-3); align-items: start; }
.words { display: grid; min-inline-size: 0; }
strong { font-weight: var(--ui-weight-medium); }
strong + span { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
/* Read to its end, on a phone over two lines. */
.under { white-space: normal; text-wrap: balance; }
@media (max-width: 48rem) { .under { display: block; padding-inline-start: calc(var(--ui-icon-md) + var(--ui-space-3)); } }
</style>
