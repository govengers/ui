<script setup lang="ts">
// A run that works or is over, beside the list: what it does now, what it asked and was answered, how far
// its plan is, what it cost.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import { useAct, type Refused } from '../act'
import AgentMark from '../parts/AgentMark.vue'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { runMarks } from '../marks'
import { linkTo } from '../routes'
import { answeredOf, wordsOf, type DeskRow } from '../rules/desk'
import { isWorking } from '../rules/runs'
import RunPlan from '../run/RunPlan.vue'
import { useTimes } from '../run/times'
import { useEntries } from '../run/useEntries'
import { useStore } from '../store'
import AskBox from './AskBox.vue'
import ChangeRule from './ChangeRule.vue'
import DecidedLine from './DecidedLine.vue'

const props = defineProps<{ row: DeskRow; /** It is the only pane on the screen. */ single: boolean }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { euro, when, name, number } = useWords()
const times = useTimes()

const run = computed(() => props.row.run)
const works = computed(() => isWorking(run.value))
/** The newest on top: what happens now is what somebody looks for. The lines behind a step stand on its page. */
const entries = useEntries(() => run.value)
const steps = computed(() => entries.value.map(({ detail: _detail, ...entry }) => entry))
const answered = computed(() => answeredOf(state.value, run.value.id))
const error = ref<Refused | null>(null)
const asking = ref(false)
const facts = computed(() => [
  { key: 'started', label: t('agents.desk.run.started'), value: `${when(run.value.startedAt)} ${run.value.by ? t('agents.desk.run.by', { name: name(run.value.by) }) : t(run.value.from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')}` },
  ...times(run.value),
  { key: 'cost', label: t('agents.desk.run.cost'), value: euro(run.value.cost) },
  ...(run.value.results > 0 ? [{ key: 'result', label: t('agents.desk.run.results'), value: `${number(run.value.results)} ${props.row.agent.makes[run.value.results === 1 ? 0 : 1]}` }] : []),
])
async function press(command: 'stopRun' | 'continueRun'): Promise<void> { error.value = await act(command, { run: run.value.id }) }
</script>

<template>
  <PaneHead :title="row.agent.name" :level="single ? 1 : 2">
    <template #lead><AgentMark :agent="row.agent" framed /></template>
    <template #subtitle><StateMark :mark="runMarks[run.state]" word /></template>
    <template #actions>
      <Button v-if="single" variant="ghost" :label="t('agents.desk.act.ask')" @click="asking = true"><template #icon><Icon name="message-square" /></template></Button>
      <Button size="sm" :to="linkTo('runs.detail', { id: run.id })!">{{ t('agents.desk.openRun') }}</Button>
    </template>
  </PaneHead>
  <article class="run" :data-run="run.id" :aria-label="run.title">
    <header>
      <h2 class="title">{{ run.title }}</h2>
      <p class="line">{{ run.line }}<span v-if="run.progress" class="figures">{{ t('agents.desk.of', run.progress) }}</span></p>
    </header>
    <div class="body">
      <section>
        <h3>{{ t('agents.desk.run.so') }}</h3>
        <Activity :entries="steps" order="newest" :limit="7" :label="t('agents.desk.run.so')"><template #text="{ entry }"><span :class="{ back: !entry.by }">{{ entry.text }}</span></template></Activity>
      </section>
      <aside>
        <DescriptionList :items="facts" beside />
        <section v-if="answered">
          <h3>{{ t('agents.desk.run.asked') }}</h3>
          <p><RouterLink :to="linkTo('desk', {}, { item: answered.id })!">{{ wordsOf(answered, answered.title) }}</RouterLink></p>
          <p><DecidedLine :request="answered" /></p>
          <p class="rule">{{ answered.rule }}</p>
          <ChangeRule :request="answered" :agent="row.agent" />
        </section>
        <RunPlan v-if="run.plan.length > 0" :run="run" :loading="false" />
      </aside>
    </div>
    <AskBox v-if="asking" :run="run" :agent="row.agent" @close="asking = false" />
  </article>
  <PaneFoot v-if="works || run.state === 'stopped'">
    <p v-if="error" class="refused" role="alert">{{ error.text }}</p>
    <Button v-if="works" data-action="stopRun" :loading="busy" @click="press('stopRun')"><template #icon><Icon name="circle-stop" /></template>{{ t('agents.desk.act.stop') }}</Button>
    <Button v-else variant="primary" data-action="continueRun" :loading="busy" @click="press('continueRun')"><template #icon><Icon name="play" /></template>{{ t('agents.desk.act.continue') }}</Button>
    <Button v-if="!single" class="ask" variant="ghost" @click="asking = true"><template #icon><Icon name="message-square" /></template>{{ t('agents.desk.act.ask') }}</Button>
  </PaneFoot>
</template>

<style scoped>
.run { container-type: inline-size; }
.title { margin: 0; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); text-wrap: balance; }
.line { margin: var(--ui-space-2) 0 0; color: var(--ui-ink-2); display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
.figures { font-variant-numeric: tabular-nums; }
.body { margin-block-start: var(--ui-space-6); display: grid; gap: var(--ui-space-8); }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
aside { display: grid; align-content: start; gap: var(--ui-space-6); }
aside p { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); }
.rule, .back { color: var(--ui-muted); overflow-wrap: anywhere; }
.refused { flex: 1 1 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
.ask { margin-inline-start: auto; }
@container (min-width: 46rem) { .body { grid-template-columns: minmax(0, 1fr) 18rem; } }
@container (max-width: 45.99rem) { aside { order: -1; } }
</style>
