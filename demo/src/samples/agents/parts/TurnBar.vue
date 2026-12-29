<script setup lang="ts">
// Whose turn it was, to scale: so long the agent worked, so long it has been waiting for a person, so
// long is left until it is due. The idea of the application in one line. What waits has the sign and the
// tone it has on the Fleet.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Moment } from '../model'
import { minute } from '../rules/time'
import { useWords } from './words'

const props = defineProps<{ agent: string; from: Moment; asked: Moment; due: Moment | null }>()
const { t } = useI18n()
const { now, span, when } = useWords()

const waited = computed(() => Math.max(minute, now.value.getTime() - props.asked))
const left = computed(() => (props.due === null ? 0 : props.due - now.value.getTime()))
const parts = computed(() => ({ worked: Math.max(minute, props.asked - props.from), yours: waited.value + Math.min(0, left.value), late: Math.max(0, -left.value), left: Math.max(0, left.value) }))
</script>

<template>
  <figure class="turn">
    <div class="bar" role="img" :aria-label="t('agents.desk.turn.label', { agent, worked: span(parts.worked), waited: span(waited) })">
      <span v-for="(size, part) in parts" v-show="size > 0" :key="part" :data-part="part" :style="{ flexGrow: size }" />
    </div>
    <figcaption>
      <span class="yours"><Icon name="hand" size="sm" />{{ t('agents.desk.turn.yours', { time: span(waited) }) }}</span>
      <span v-if="due === null">{{ t('agents.desk.turn.none') }}</span>
      <span v-else-if="left < 0" class="late">{{ t('agents.desk.turn.late', { time: when(due), late: span(-left) }) }}</span>
      <span v-else>{{ t('agents.desk.turn.left', { time: when(due) }) }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.turn { margin: 0; display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.bar { display: flex; gap: 2px; block-size: var(--ui-space-2); }
.bar > * { flex: 0 1 0; min-inline-size: var(--ui-space-1); border-radius: 1px; }
.bar > :first-child { border-start-start-radius: var(--ui-radius-sm); border-end-start-radius: var(--ui-radius-sm); }
.bar > :last-child { border-start-end-radius: var(--ui-radius-sm); border-end-end-radius: var(--ui-radius-sm); }
[data-part="worked"] { background: var(--ui-muted); }
[data-part="yours"] { background: var(--ui-warning-soft); border: var(--ui-border-width) solid var(--ui-warning); }
[data-part="late"] { background: var(--ui-danger); }
[data-part="left"] { background: var(--ui-track); }
figcaption { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.yours { display: inline-flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.yours > * { color: var(--ui-warning-ink); }
.late { color: var(--ui-danger); }
@media (forced-colors: active) {
  .bar > * { forced-color-adjust: none; border: 1px solid CanvasText; background: Canvas; }
  [data-part="yours"] { background: Highlight; }
}
</style>
