<script setup lang="ts">
// DecisionChosen: the answers there were, once one of them is given: they stay where they stood, and which
// one it was is seen beside those it was not.
import Icon from '../../Icon/Icon.vue'
import type { DecisionChoice } from './decision'

defineProps<{ choices: readonly DecisionChoice[]; chosen: string }>()
</script>

<template>
  <ul class="ui-decision-chosen">
    <li v-for="{ key, label, description } in choices" :key="key" :aria-current="key === chosen || undefined">
      <Icon :name="key === chosen ? 'circle-dot' : 'circle'" />
      <p class="ui-decision-chosen__label">{{ label }}</p>
      <p v-if="description" class="ui-decision-chosen__text">{{ description }}</p>
    </li>
  </ul>
</template>

<style scoped>
.ui-decision-chosen { grid-column: 1 / -1; display: grid; gap: var(--ui-space-3); margin: 0 0 var(--ui-space-3); padding: 0; list-style: none; }
li { display: grid; grid-template-columns: var(--ui-icon-md) minmax(0, 1fr); column-gap: var(--ui-space-3); color: var(--ui-muted); }
li > .ui-icon { height: 1lh; }
.ui-decision-chosen__text { grid-column: 2; }
li[aria-current] :is(.ui-icon, .ui-decision-chosen__label) { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
li[aria-current] .ui-decision-chosen__text { color: var(--ui-ink-2); }
</style>
