<script setup lang="ts">
// One run, live: what it did and is doing, its plan, what it changed, and a word to it in between.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type Fact, type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import { useAct } from '../act'
import type { CommandName, InputOf } from '../commands'
import { runMarks } from '../marks'
import type { Request } from '../model'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { isPending, wordsOf } from '../rules/desk'
import { isOver, isWorking } from '../rules/runs'
import { find, get } from '../rules/tables'
import { useReading, useStore } from '../store'
import RunFiles from './RunFiles.vue'
import RunPlan from './RunPlan.vue'
import TellBox from './TellBox.vue'
import { entriesOf, type RunEntry } from './entries'

const { t } = useI18n()
const route = useRoute()
const { state } = useStore()
const { act, busy } = useAct()
const { euro, span, when, now, name } = useWords()
const { loading, failed, retry } = useReading()

const id = computed(() => String(route.params['id']))
const run = computed(() => find(state.value, 'runs', id.value))
const works = computed(() => run.value !== undefined && isWorking(run.value))
const entries = computed(() => (run.value === undefined ? [] : entriesOf(state.value, run.value, { told: t('agents.run.told'), of: (done, of) => t('agents.desk.of', { done, of }) })))
/** Where trying again makes sense: at the last thing that went wrong. */
const lastFailure = computed(() => entries.value.filter((entry) => entry.tone === 'danger').at(-1)?.id)
const waiting = computed(() => state.value.requests.filter((request) => request.run === id.value && isPending(request)))
const toDesk = (request: Request) => linkTo('desk', {}, { item: request.id })!

/** What went wrong with the last press; the next one clears it. */
const refused = ref('')
async function run_<Name extends CommandName>(command: Name, input: InputOf<Name>): Promise<boolean> {
  refused.value = (await act(command, input))?.text ?? ''
  return refused.value === ''
}

const facts = computed<Fact[]>(() => {
  const now_ = run.value
  if (now_ === undefined) return []
  const agent = get(state.value, 'agents', now_.agent)
  const to = linkTo('agents.detail', { id: agent.id })
  const by = now_.by ? t('agents.desk.run.by', { name: name(now_.by) }) : t(now_.from === 'event' ? 'agents.desk.run.byEvent' : 'agents.desk.run.bySchedule')
  return [
    { label: t('agents.run.agent'), value: t('agents.run.version', { agent: agent.name, n: now_.version }), ...(to ? { to } : {}) },
    { label: t('agents.desk.run.started'), value: `${when(now_.startedAt)} ${by}` },
    { label: t(works.value ? 'agents.desk.run.runs' : isOver(now_) ? 'agents.desk.run.took' : 'agents.run.worked'), value: span(Math.max(60_000, (works.value ? now.value.getTime() : now_.since) - now_.startedAt)) },
    { label: t('agents.desk.run.cost'), value: agent.perRun === null ? t('agents.run.noLimit', { cost: euro(now_.cost) }) : t('agents.run.limit', { cost: euro(now_.cost), limit: euro(agent.perRun) }) },
    ...(now_.continues ? [{ label: t('agents.run.continues'), value: now_.continues, to: linkTo('runs.detail', { id: now_.continues })! }] : []),
  ]
})

const discarding = ref(false)
const actions = computed<PageAction[]>(() => {
  if (run.value === undefined) return []
  if (works.value) return [{ label: t('agents.desk.act.stop'), icon: 'circle-stop', action: 'stopRun', loading: busy.value, run: () => void run_('stopRun', { run: id.value }) }]
  if (run.value.state !== 'stopped') return []
  return [
    { label: t('agents.desk.act.continue'), icon: 'play', action: 'continueRun', primary: true, loading: busy.value, run: () => void run_('continueRun', { run: id.value }) },
    ...(run.value.files.length > 0 ? [{ label: t('agents.run.discard', { n: run.value.files.length }, run.value.files.length), icon: 'trash-2' as const, danger: true, run: () => { discarding.value = true } }] : []),
  ]
})
async function discard(): Promise<void> {
  if (await run_('discardChanges', { run: id.value })) discarding.value = false
}
</script>

<template>
  <Page data-page="runs.detail">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.run.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('agents.desk.failed.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="run === undefined" page kind="not-found" :title="t('agents.run.missing', { id })"><template #action><Button :to="linkTo('desk')!">{{ t('agents.run.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="run.title" :back="linkTo('desk')!" :back-label="t('agents.nav.desk')" :actions="actions" :facts="facts" :loading="loading">
        <template v-if="!loading" #subtitle><span class="now"><StateMark :mark="runMarks[run.state]" word /><span>{{ run.line }}</span><span v-if="run.progress && works">{{ t('agents.desk.of', run.progress) }}</span></span></template>
      </PageHeader>
      <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
      <ul v-if="waiting.length > 0" class="waiting">
        <li v-for="request in waiting" :key="request.id"><span>{{ wordsOf(request, request.title) }}</span><Button variant="primary" size="sm" :to="toDesk(request)">{{ t('agents.run.decide') }}</Button></li>
      </ul>
      <div class="columns">
        <RunPlan v-if="run.plan.length > 0" :run="run" :works="works" @edit="(edit) => run_('editPlan', edit)" />
        <section>
          <h2>{{ t('agents.desk.run.so') }}</h2>
          <Activity :entries="entries" :loading="loading" :limit="12" :label="t('agents.desk.run.so')">
            <template #text="{ entry }"><code v-if="(entry as RunEntry).asked">{{ (entry as RunEntry).asked }}</code><span :class="{ back: !entry.by }">{{ entry.text }}</span></template>
            <template #end="{ entry }"><Button v-if="!works && entry.id === lastFailure" size="sm" variant="ghost" data-action="retryFrom" @click="run_('retryFrom', { run: run.id, step: entry.id })">{{ t('agents.run.retry') }}</Button></template>
          </Activity>
          <TellBox v-if="works" :run="run" />
        </section>
        <RunFiles v-if="run.files.length > 0" :files="run.files" />
      </div>
    </template>
    <Dialog v-if="run" v-model="discarding" :title="t('agents.run.discardTitle', { n: run.files.length }, run.files.length)" :busy="busy">
      <p>{{ t('agents.run.discardText') }}</p>
      <template #actions>
        <Button variant="ghost" @click="discarding = false">{{ t('agents.desk.act.cancel') }}</Button>
        <Button variant="danger" data-action="discardChanges" :loading="busy" @click="discard">{{ t('agents.run.discard', { n: run.files.length }, run.files.length) }}</Button>
      </template>
    </Dialog>
  </Page>
</template>

<style scoped>
.now { display: inline-flex; flex-wrap: wrap; align-items: center; column-gap: var(--ui-space-3); font-variant-numeric: tabular-nums; }
.refused { margin: 0; color: var(--ui-danger); }
.waiting { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--ui-space-2); }
.waiting li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-4); padding: var(--ui-space-3) var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-selected); color: var(--ui-on-selected); font-weight: var(--ui-weight-medium); }
.columns { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
h2 { margin: 0 0 var(--ui-space-3); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
section { min-inline-size: 0; }
code { display: block; color: var(--ui-ink-2); font-family: var(--ui-font-mono); font-size: var(--ui-text-xs); overflow-wrap: anywhere; }
.back { color: var(--ui-muted); overflow-wrap: anywhere; }
@media (min-width: 64rem) {
  .columns { grid-template: auto 1fr / minmax(0, 1fr) 20rem; column-gap: var(--ui-space-12); }
  .columns > * { grid-column: 2; }
  .columns > section { grid-area: 1 / 1 / span 2; }
}
</style>
