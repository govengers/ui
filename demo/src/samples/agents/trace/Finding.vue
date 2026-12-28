<script setup lang="ts">
// The one thing to know about a run before reading any row: worked out from the rows, never written into
// the data. Where a step was repeated without end, the limit against it is one press away.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { Moment, Run, Step } from '../model'
import { useWords } from '../parts/words'
import { get } from '../rules/tables'
import { findingOf, isKept, usualCost, type TraceRow } from '../rules/trace'
import { goingOn } from '../rules/words'
import { useStore } from '../store'
import LimitDialog from './LimitDialog.vue'

const props = defineProps<{ run: Run; kinds: readonly TraceRow[]; steps: readonly Step[]; until: Moment; loading: boolean }>()
const { t, locale } = useI18n()
const { state } = useStore()
const { euro, took } = useWords()
const agent = computed(() => get(state.value, 'agents', props.run.agent))
const finding = computed(() => findingOf(props.run, props.kinds))
const total = computed(() => took((props.until - props.run.startedAt) / 1000))
/** What the agent did is its own sentence and English: it goes on in one, and is quoted in another language. */
const named = (name: string): string => (locale.value.startsWith('en') ? goingOn(name) : name)
const text = computed(() => {
  const found = finding.value
  if (found.kind === 'repeated') return t('agents.trace.repeated', { name: named(found.row.name), n: found.times, cents: euro(found.cents), of: euro(found.of) })
  if (found.kind === 'longest') return t('agents.trace.longest', { name: named(found.row.name), took: took(found.row.seconds), of: total.value })
  // It looked nothing up: only its own words, and no tool was asked.
  if (isKept(state.value, props.run) && props.steps.every((step) => step.asked === '' && step.back === '')) return t('agents.trace.alone')
  return t('agents.trace.nothing', { took: total.value, cost: euro(props.run.cost) })
})
const usual = computed(() => usualCost(state.value, props.run.agent))
const limiting = ref(false)
</script>

<template>
  <div class="finding">
    <Skeleton v-if="loading" width="min(100%, 34rem)" />
    <template v-else>
      <p><strong>{{ text }}</strong><span v-if="usual !== undefined">{{ t('agents.trace.usual', { agent: agent.name, cost: euro(usual) }) }}</span><span v-if="finding.kind === 'repeated' && agent.sameStep !== null">{{ t('agents.trace.limited', { n: agent.sameStep }) }}</span></p>
      <Button v-if="finding.kind === 'repeated'" :variant="agent.sameStep === null ? 'primary' : 'secondary'" @click="limiting = true">{{ t(agent.sameStep === null ? 'agents.trace.limit' : 'agents.trace.changeLimit') }}</Button>
    </template>
    <LimitDialog v-model="limiting" :agent="agent" />
  </div>
</template>

<style scoped>
.finding { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-6); min-block-size: var(--ui-control-h); }
p { flex: 1 1 24rem; margin: 0; display: grid; gap: var(--ui-space-1); max-inline-size: var(--ui-content-max); text-wrap: pretty; }
strong { font-weight: var(--ui-weight-semibold); }
span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
