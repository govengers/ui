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
const { euro, time, took } = useWords()
const agent = computed(() => get(state.value, 'agents', props.run.agent))
const finding = computed(() => findingOf(props.run, props.kinds))
const total = computed(() => took((props.until - props.run.startedAt) / 1000))
/** What the agent did is its own sentence and English: it goes on in one, and is quoted in another language. */
const named = (name: string): string => (locale.value.startsWith('en') ? goingOn(name) : name)
const text = computed(() => {
  const found = finding.value
  if (found.kind === 'repeated') return t('agents.trace.repeated', { name: named(found.row.name), n: found.times, cents: euro(found.cents), of: euro(found.of) })
  if (found.kind === 'failed') return t('agents.trace.failed', { name: named(found.step.doing), time: time(found.step.at + (found.step.seconds ?? 0) * 1000) })
  if (found.kind === 'longest') return t('agents.trace.longest', { name: named(found.row.name), took: took(found.row.seconds), of: total.value })
  // It looked nothing up: only its own words, and no tool was asked.
  if (isKept(state.value, props.run) && props.steps.every((step) => step.asked === '' && step.back === '')) return t('agents.trace.alone')
  return t('agents.trace.nothing', { took: total.value, cost: euro(props.run.cost) })
})
/** What came back, and whether it went through afterwards; what an ordinary run costs is not the point then. */
const failed = computed(() => (finding.value.kind === 'failed' ? [finding.value.step.back, finding.value.passedAt === undefined ? '' : t('agents.trace.passedLater', { time: time(finding.value.passedAt) })].filter(Boolean).join(' ') : ''))
/** What the run itself made of it in the end, where it did the same over and over. */
const closing = computed(() => {
  const last = props.steps.at(-1)
  return finding.value.kind === 'repeated' && last?.state === 'done' && !finding.value.row.steps.includes(last) ? last.back : ''
})
const usual = computed(() => usualCost(state.value, props.run.agent))
const limiting = ref(false)
</script>

<template>
  <div class="finding">
    <Skeleton v-if="loading" width="min(100%, 34rem)" />
    <template v-else>
      <p :data-found="finding.kind !== 'nothing' || undefined"><strong>{{ text }}</strong><span v-if="closing" class="closing">{{ closing }}</span><span v-if="failed">{{ failed }}</span><span v-else-if="usual !== undefined">{{ t('agents.trace.usual', { agent: agent.name, cost: euro(usual) }) }}</span><span v-if="finding.kind === 'repeated' && agent.sameStep !== null">{{ t('agents.trace.limited', { n: agent.sameStep }) }}</span></p>
      <Button v-if="finding.kind === 'repeated'" :variant="agent.sameStep === null ? 'primary' : 'secondary'" @click="limiting = true">{{ t(agent.sameStep === null ? 'agents.trace.limit' : 'agents.trace.changeLimit') }}</Button>
    </template>
    <LimitDialog v-model="limiting" :agent="agent" />
  </div>
</template>

<style scoped>
.finding { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3) var(--ui-space-6); min-block-size: var(--ui-control-h); }
p { flex: 1 1 24rem; margin: 0; display: grid; gap: var(--ui-space-1); max-inline-size: var(--ui-content-max); text-wrap: pretty; }
/* It is what the view is for: it leads over the rows it was worked out from. That there is none does not. */
strong { font-weight: var(--ui-weight-semibold); }
[data-found] > strong { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
@media (max-width: 47.99rem) { [data-found] > strong { font-size: var(--ui-text-lg); } }
span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.closing { color: var(--ui-ink-2); font-size: inherit; }
</style>
