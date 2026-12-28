<script setup lang="ts">
// A run that works or is over, beside the list: what it does now, how far its plan is, what it cost.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useAct, type Refused } from '../act'
import AgentMark from '../parts/AgentMark.vue'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { runMarks } from '../marks'
import type { DeskRow } from '../rules/desk'
import { isWorking } from '../rules/runs'
import { stepsOf } from '../rules/trace'
import { linkTo } from '../routes'
import { useStore } from '../store'
import AskBox from './AskBox.vue'

const props = defineProps<{ row: DeskRow }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { euro, span, time, when, now, name, number } = useWords()

const run = computed(() => props.row.run)
const works = computed(() => isWorking(run.value))
/** The newest on top: what happens now is what somebody looks for. */
const steps = computed(() => stepsOf(state.value, run.value).slice(-7).reverse())
const openRun = computed(() => linkTo('runs.detail', { id: run.value.id }))
const error = ref<Refused | null>(null)
const asking = ref(false)
const facts = computed(() => [
  { label: t('agents.desk.run.started'), value: `${when(run.value.startedAt)} ${run.value.by ? t('agents.desk.run.by', { name: name(run.value.by) }) : t(run.value.from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')}` },
  { label: t(works.value ? 'agents.desk.run.runs' : 'agents.desk.run.took'), value: span(Math.max(60_000, (works.value ? now.value.getTime() : run.value.since) - run.value.startedAt)) },
  { label: t('agents.desk.run.cost'), value: euro(run.value.cost) },
  ...(run.value.results > 0 ? [{ label: t('agents.desk.run.results'), value: `${number(run.value.results)} ${props.row.agent.makes[run.value.results === 1 ? 0 : 1]}` }] : []),
])
</script>

<template>
  <article class="run" :data-run="run.id" :aria-label="run.title">
    <div class="scroll" tabindex="-1">
      <header>
        <div class="who">
          <AgentMark :agent="row.agent" framed />
          <div><strong>{{ row.agent.name }}</strong><StateMark :mark="runMarks[run.state]" word /></div>
          <Button v-if="openRun" class="open" size="sm" :to="openRun">{{ t('agents.desk.openRun') }}</Button>
        </div>
        <h2>{{ run.title }}</h2>
        <p class="line">{{ run.line }}<span v-if="run.progress" class="figures">{{ t('agents.desk.of', run.progress) }}</span></p>
      </header>
      <dl><div v-for="fact in facts" :key="fact.label"><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div></dl>
      <div class="body">
        <section>
          <h3>{{ t('agents.desk.run.so') }}</h3>
          <ol class="steps">
            <li v-for="step in steps" :key="step.id" :data-state="step.state">
              <time>{{ time(step.at) }}</time>
              <div>{{ step.state === 'running' ? step.doing : step.done }}<p v-if="step.back">{{ step.back }}</p></div>
            </li>
          </ol>
        </section>
        <section v-if="run.plan.length > 0">
          <h3>{{ t('agents.desk.run.plan') }}</h3>
          <ol class="plan">
            <li v-for="step in run.plan" :key="step.id" :data-state="step.state"><Icon :name="step.state === 'done' ? 'check' : step.state === 'doing' ? 'circle-dot' : 'circle-dashed'" size="sm" />{{ step.text }}</li>
          </ol>
        </section>
      </div>
      <AskBox v-if="asking" :run="run" :agent="row.agent" @close="asking = false" />
    </div>
    <footer v-if="works || run.state === 'stopped'">
      <p v-if="error" role="alert">{{ error.text }}</p>
      <Button v-if="works" data-action="stopRun" :loading="busy" @click="act('stopRun', { run: run.id }).then((refused) => { error = refused })"><template #icon><Icon name="circle-stop" /></template>{{ t('agents.desk.act.stop') }}</Button>
      <Button v-else variant="primary" data-action="continueRun" :loading="busy" @click="act('continueRun', { run: run.id }).then((refused) => { error = refused })"><template #icon><Icon name="play" /></template>{{ t('agents.desk.act.continue') }}</Button>
      <Button class="ask" variant="ghost" @click="asking = true"><template #icon><Icon name="message-square" /></template>{{ t('agents.desk.act.ask') }}</Button>
    </footer>
  </article>
</template>

<style scoped>
.run { display: flex; flex-direction: column; min-block-size: 0; block-size: 100%; container-type: inline-size; }
.scroll { flex: 1; min-block-size: 0; overflow: auto; overscroll-behavior: contain; padding: var(--ui-space-6) var(--desk-gutter); outline: none; }
.who { display: flex; align-items: center; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.who > div { display: grid; }
.open { margin-inline-start: auto; }
h2 { margin: var(--ui-space-4) 0 0; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); text-wrap: balance; }
.line { margin: var(--ui-space-2) 0 0; color: var(--ui-ink-2); display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
.figures { font-family: var(--ui-font-figures); color: var(--ui-ink); }
dl { margin: var(--ui-space-5) 0 0; display: flex; flex-wrap: wrap; gap: var(--ui-space-3) var(--ui-space-8); font-size: var(--ui-text-sm); }
dt { color: var(--ui-muted); }
dd { margin: 0; }
.body { margin-block-start: var(--ui-space-8); display: grid; gap: var(--ui-space-8); }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ol { margin: 0; padding: 0; list-style: none; }
.steps li { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.steps time { color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.steps p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); max-inline-size: var(--ui-measure); overflow-wrap: anywhere; }
.steps [data-state="failed"] > div { color: var(--ui-danger); }
.plan { display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); }
.plan li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-2); align-items: start; }
.plan .ui-icon { margin-block-start: 0.15em; }
.plan [data-state="done"] { color: var(--ui-muted); }
.plan [data-state="doing"] { font-weight: var(--ui-weight-medium); }
.plan [data-state="doing"] .ui-icon { color: var(--ui-info); }
.plan [data-state="open"] { color: var(--ui-ink-2); }
.plan [data-state="dropped"] { color: var(--ui-muted); text-decoration: line-through; }
footer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--desk-gutter); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
footer p { flex: 1 1 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
.ask { margin-inline-start: auto; }
@container (min-width: 44rem) { .body { grid-template-columns: minmax(0, 1fr) 15rem; } }
</style>
