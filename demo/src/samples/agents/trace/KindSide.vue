<script setup lang="ts">
// A step that was done several times, as one thing: how often, how long, for how much, and each of them to open.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import type { CellState } from '../../../../../ui/CellGrid/cells'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import type { Moment, Run } from '../model'
import { useWords } from '../parts/words'
import { isFine, secondsOf, type TraceRow } from '../rules/trace'
import { useStore } from '../store'

const props = defineProps<{ run: Run; kind: TraceRow; until: Moment }>()
const emit = defineEmits<{ choose: [id: string] }>()
const { t } = useI18n()
const { took, share, percent, time } = useWords()
const { state } = useStore()
const fine = computed(() => isFine(state.value, props.run))
const count = computed(() => props.kind.steps.length)
const facts = computed(() => [
  { key: 'times', label: t('agents.trace.often'), value: t('agents.trace.times', { n: count.value }) },
  { key: 'cost', label: t('agents.trace.together'), value: props.kind.cents === 0 ? t('agents.trace.free') : t('agents.trace.share', { cost: share(props.kind.cents, fine.value), share: percent(props.kind.cents / Math.max(1, props.run.cost)) }) },
  { key: 'took', label: t('agents.trace.took'), value: took(props.kind.seconds) },
  { key: 'each', label: t('agents.trace.each'), value: [took(props.kind.seconds / count.value), share(props.kind.cents / count.value, fine.value)].filter(Boolean).join(', ') },
  { key: 'first', label: t('agents.trace.first'), value: time(props.kind.at) },
  { key: 'last', label: t('agents.trace.last'), value: time(props.kind.steps.at(-1)!.at) },
])
/** Only the ones there are. */
const states = computed<CellState[]>(() => ([
  { key: 'done', label: t('agents.state.done') }, { key: 'failed', label: t('agents.state.failed'), icon: 'x', tone: 'danger' }, { key: 'running', label: t('agents.state.working'), icon: 'circle-dot', tone: 'info' }, { key: 'stopped', label: t('agents.state.stopped'), icon: 'circle-stop' },
] satisfies CellState[]).filter(({ key }) => props.kind.steps.some((step) => step.state === key)))
const cells = computed(() => [{ key: 'all', cells: props.kind.steps.map((step, index) => ({ key: step.id, label: `${t('agents.desk.of', { done: index + 1, of: count.value })}, ${took(secondsOf(step, props.until))}`, state: step.state })) }])
</script>

<template>
  <PaneHead :title="kind.name" />
  <div class="kind">
    <DescriptionList :items="facts" beside />
    <CellGrid :model-value="null" size="sm" :label="kind.name" :groups="cells" :states="states" @update:model-value="(id: string | null) => { if (id) emit('choose', id) }" />
  </div>
</template>

<style scoped>
.kind { display: grid; gap: var(--ui-space-5); }
</style>
