<script setup lang="ts">
// What stands out about an issue in a row of the list, behind its title: the same words as on its card,
// as short as a row allows.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { marks } from '../marks'
import type { Issue } from '../model'
import { useStanding } from '../parts/standing'

const props = defineProps<{ issue: Issue; /** There is no column for the priority: more than the usual one is said here. */ weighs?: boolean | undefined }>()
const { t } = useI18n()
const { shortOf } = useStanding()
const signs = computed(() => {
  const { priority } = props.issue
  const weight = props.weighs && (priority === 'urgent' || priority === 'high') ? { icon: marks.priority[priority].icon, text: t(marks.priority[priority].word), tone: priority === 'urgent' ? 'danger' : undefined } : undefined
  return [weight, shortOf(props.issue)].filter((sign) => sign !== undefined)
})
</script>

<template>
  <span v-for="sign in signs" :key="sign.icon" class="sign" :data-tone="sign.tone"><span><Icon :name="sign.icon" size="sm" />{{ sign.text }}</span></span>
</template>

<style scoped>
.sign { flex: none; white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-xs); }
[data-tone="warning"] { color: var(--ui-warning-ink); }
[data-tone="danger"] { color: var(--ui-danger); }
/* The line under the link is the title's: a box of its own in the row has none. */
.sign > span { display: inline-block; }
.sign :deep(svg) { margin-inline-end: var(--ui-space-1); vertical-align: -0.2em; }
</style>
