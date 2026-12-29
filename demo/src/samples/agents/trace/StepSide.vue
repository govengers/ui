<script setup lang="ts">
// One step: when, how long, for how much and by which model, what it was asked and what came back.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { formatDateTime } from '../../../../../ui/format'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import type { Refused } from '../act'
import type { Moment, Run, Step } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { outputOf } from '../rules/outputs'
import { isWorking } from '../rules/runs'
import { find } from '../rules/tables'
import { workedOut } from '../rules/tests'
import { costOf } from '../rules/tokens'
import { isFine, isKept, secondsOf, type TraceRow } from '../rules/trace'
import OutputLines from '../run/OutputLines.vue'
import { useRetry } from '../run/useRetry'
import { useStore } from '../store'
import KeepCase from './KeepCase.vue'

const props = defineProps<{ run: Run; step: Step; kind: TraceRow; /** Where it stands among all steps of the run, and how many those are. */ place: number; all: number; /** Whether the keys lead to one before and after it: while somebody searches they go through what was found. */ before: boolean; after: boolean; searched: boolean; until: Moment }>()
defineEmits<{ go: [by: 1 | -1] }>()
const { t, locale } = useI18n()
const route = useRoute()
const { state } = useStore()
const { retry: tryFrom, busy } = useRetry()
const { took, share, number, percent } = useWords()

const cents = computed(() => costOf(props.step) * 100)
const facts = computed(() => [
  { key: 'started', label: t('agents.desk.run.started'), value: formatDateTime(new Date(props.step.at), locale.value, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) },
  { key: 'took', label: t('agents.trace.took'), value: took(secondsOf(props.step, props.until)) },
  { key: 'cost', label: t('agents.desk.run.cost'), value: cents.value === 0 ? t('agents.trace.free') : t('agents.trace.share', { cost: share(cents.value, isFine(state.value, props.run)), share: percent(cents.value / Math.max(1, props.run.cost)) }) },
])
/** What the cost is made of; a tool has none. It stands last: first comes what the step was about. */
const tokens = computed(() => {
  const { model, read, cached, written } = props.step
  return model === null ? [] : [
    { key: 'model', label: t('agents.trace.model'), value: t(`agents.trace.models.${model}`) },
    { key: 'read', label: t('agents.trace.read'), value: number(read + cached) },
    { key: 'cached', label: t('agents.trace.cached'), value: number(cached) },
    { key: 'written', label: t('agents.trace.written'), value: number(written) },
  ]
})
const where = computed(() => {
  const [n, of] = [props.place + 1, props.kind.steps.length]
  return of > 1 ? t('agents.trace.again', { n, all: props.all, nth: props.kind.steps.indexOf(props.step) + 1, of }) : t('agents.trace.place', { n, all: props.all })
})
/** At an end the button says so. */
const end = (goesOn: boolean, at: 'first' | 'last') => (goesOn ? {} : { disabled: true, reason: t(`agents.trace.${at}${props.searched ? 'Found' : 'Step'}`) })
const output = computed(() => outputOf(state.value, props.run, props.step))
const kept = computed(() => isKept(state.value, props.run))
const refused = ref<Refused | null>(null)
const retry = async (): Promise<void> => { refused.value = await tryFrom(props.run.id, props.step.id) }
/** Only an agent that has cases can get one more. */
/** Only what leaves an amount can be tested. */
const set = computed(() => (workedOut(state.value, props.run.id) === undefined ? undefined : state.value.sets.find((each) => each.agent === props.run.agent && find(state.value, 'cases', `${each.id}/1`))))
const keeping = ref(false)
const keptAs = computed(() => state.value.cases.find((each) => each.from === props.run.id))
</script>

<template>
  <PaneHead :title="step.state === 'running' ? step.doing : step.done" :subtitle="where">
    <template #actions>
      <Button size="sm" variant="ghost" :label="t('agents.run.keys.previous')" keys="k" v-bind="end(before, 'first')" @click="$emit('go', -1)"><template #icon><Icon name="chevron-up" /></template></Button>
      <Button size="sm" variant="ghost" :label="t('agents.run.keys.next')" keys="j" v-bind="end(after, 'last')" @click="$emit('go', 1)"><template #icon><Icon name="chevron-down" /></template></Button>
    </template>
  </PaneHead>
  <div class="step" :data-step="step.id">
    <DescriptionList :items="facts" beside />
    <section v-if="step.asked"><h3>{{ t('agents.run.asked') }}</h3><code>{{ step.asked }}</code></section>
    <section v-if="step.back || output?.length">
      <h3>{{ t('agents.run.cameBack') }}</h3>
      <p v-if="step.back" :data-failed="step.state === 'failed' || undefined">{{ step.back }}</p>
      <OutputLines v-if="output?.length" :key="step.id" :lines="output" :label="t('agents.run.cameBack')" :tail="step.state === 'running'" />
    </section>
    <DescriptionList v-if="tokens.length > 0" :items="tokens" beside />
    <p v-if="!kept" class="gone">{{ t('agents.trace.gone') }}</p>
  </div>
  <PaneFoot v-if="kept">
    <p v-if="refused" class="refused" role="alert">{{ refused.text }}</p>
    <Button size="sm" :to="{ name: 'runs.detail', params: { id: run.id }, query: { ...route.query, step: step.id } }" replace>{{ t('agents.run.inActivity') }}</Button>
    <Button v-if="step.state === 'failed' && !isWorking(run)" size="sm" data-action="retryFrom" :loading="busy" @click="retry">{{ t('agents.run.retry') }}</Button>
    <!-- One box for both: the focus goes from the button that is gone to the link in its place, and not to "Try from here". -->
    <span class="case">
      <Button v-if="keptAs" size="sm" :to="linkTo('tests.detail', { id: keptAs.set }, { case: String(keptAs.n) })!">{{ t('agents.chat.keep.kept', { n: keptAs.n }) }}</Button>
      <Button v-else-if="set" size="sm" @click="keeping = true">{{ t('agents.trace.keep') }}</Button>
    </span>
    <KeepCase v-if="set" v-model="keeping" :run="run" />
  </PaneFoot>
</template>

<style scoped>
.step { display: grid; gap: var(--ui-space-5); }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); color: var(--ui-muted); }
section { min-inline-size: 0; }
section > p { margin: 0 0 var(--ui-space-2); overflow-wrap: anywhere; }
[data-failed] { color: var(--ui-danger); }
code { font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.case { display: contents; }
.gone { margin: 0; color: var(--ui-muted); }
.refused { flex: 1 1 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
