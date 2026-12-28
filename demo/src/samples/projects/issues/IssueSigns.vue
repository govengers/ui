<script setup lang="ts">
// What stands out about an issue in a row of the list, behind its title: the same words as on its card,
// as short as a row allows.
import { computed } from 'vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Issue } from '../model'
import { useStanding } from '../parts/standing'

const props = defineProps<{ issue: Issue }>()
const { shortOf } = useStanding()
const sign = computed(() => shortOf(props.issue))
</script>

<template>
  <span v-if="sign" class="sign" :data-tone="sign.tone"><Icon :name="sign.icon" size="sm" />{{ sign.text }}</span>
</template>

<style scoped>
.sign { flex: none; white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-xs); }
[data-tone] { color: var(--ui-warning-ink); }
.sign > :first-child { margin-inline-end: var(--ui-space-1); vertical-align: -0.2em; }
</style>
