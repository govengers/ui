<script setup lang="ts">
// What a row of the Desk says: a sentence for what is needed or happening, who, and until when.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AgentMark from '../parts/AgentMark.vue'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { runMarks } from '../marks'
import type { DeskRow } from '../rules/desk'

const props = defineProps<{ row: DeskRow; group: 'yours' | 'working' | 'finished' }>()
const { t } = useI18n()
const { euro, due, isUrgent, time, when } = useWords()
const run = computed(() => props.row.run)
/** Only what is out of the ordinary has a sign: the group says the rest. */
const mark = computed(() => (['stuck', 'waiting', 'failed', 'stopped', 'declined'].includes(run.value.state) ? runMarks[run.value.state] : null))
</script>

<template>
  <span class="line" :data-group="group">
    <AgentMark :agent="row.agent" />
    <span class="first">
      <span class="title">{{ row.title }}</span>
      <span v-if="group === 'yours' && row.amount !== null" class="amount">{{ euro(row.amount) }}</span>
      <template v-else-if="group === 'finished'"><StateMark v-if="mark" :mark="mark" /><span class="end">{{ when(run.since) }}</span></template>
    </span>
    <span v-if="group !== 'finished'" class="second">
      <StateMark v-if="mark" :mark="mark" />
      <template v-if="group === 'yours'">
        <span class="cut">{{ row.agent.name }}</span>
        <span v-if="row.request?.due" class="end" :class="{ urgent: isUrgent(row.request.due) }">{{ due(row.request.due) }}</span>
      </template>
      <template v-else>
        <Transition name="ui-swap" mode="out-in"><span :key="run.line" class="cut">{{ run.line }}</span></Transition>
        <span class="end">{{ run.progress ? t('agents.desk.of', run.progress) : time(run.startedAt) }}</span>
      </template>
    </span>
  </span>
</template>

<style scoped>
.line { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--ui-space-3); inline-size: 100%; font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.line > .mark { margin-block-start: calc((1lh - var(--ui-icon-md)) / 2); }
.first, .second { grid-column: 2; display: flex; align-items: center; gap: var(--ui-space-1); min-inline-size: 0; }
.title, .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.title { font-weight: var(--ui-weight-medium); color: var(--ui-ink); }
[data-group="yours"] .title { font-weight: var(--ui-weight-semibold); }
[data-group="finished"] .title { font-weight: var(--ui-weight-normal); color: var(--ui-ink-2); }
.second { color: var(--ui-muted); }
.end, .amount { flex: none; margin-inline-start: auto; padding-inline-start: var(--ui-space-2); font-variant-numeric: tabular-nums lining-nums; }
.end { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.first .state + .end { margin-inline-start: 0; }
.first .state { margin-inline-start: auto; }
.amount { font-family: var(--ui-font-figures); color: var(--ui-ink); }
.urgent { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
/* A narrow list beside the request: a title takes a second line rather than losing its end. */
@media (min-width: 48rem) and (max-width: 64rem) { .title { white-space: normal; text-wrap: pretty; } .first { align-items: baseline; } }
</style>
