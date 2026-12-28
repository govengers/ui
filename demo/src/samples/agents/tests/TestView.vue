<script setup lang="ts">
// Is the changed agent good enough to go live? First the answer, never without what got worse; then every
// case at once, those that need a look by name, and the sentence that would repair them.
import { computed, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import PublishDialog from '../parts/PublishDialog.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { useReading } from '../store'
import CaseSide from './CaseSide.vue'
import TestCases from './TestCases.vue'
import TestGrid from './TestGrid.vue'
import TestScore from './TestScore.vue'
import TestVerdict from './TestVerdict.vue'
import Suggestion from './Suggestion.vue'
import { useTest } from './useTest'

const { t } = useI18n()
const route = useRoute()
const { act, busy } = useAct()
const { euro } = useWords()
const { loading, failed, retry } = useReading()
const id = computed(() => String(route.params['id']))
const shown = useTest(() => id.value)
const { set, agent: open, test, current, says, verdict, opened } = shown
const { agent, stand, testPrice } = open

const refused = ref('')
const publishing = ref(false)
const running = computed(() => test.value?.state === 'running')
async function run(): Promise<void> {
  shown.outcome.value = null
  refused.value = (await act('runTest', { set: id.value }))?.text ?? ''
}
const stop = async (): Promise<void> => { refused.value = (await act('stopTest', { test: test.value!.id }))?.text ?? '' }
const actions = computed<PageAction[]>(() => {
  if (running.value) return [{ label: t('agents.test.stop'), icon: 'circle-stop', action: 'stopTest', run: () => void stop() }]
  const draft = agent.value?.draft ?? null
  const may = stand.value === 'tested' && current.value
  const key = draft === null ? 'live' : current.value ? 'again' : 'draft'
  return [
    // The one step: publish what is better; test what has not been; else repair, which stands with what is wrong.
    ...(may ? [{ label: t('agents.agent.publish.open', { n: draft!.version }), icon: 'git-merge' as const, primary: verdict.value.worse === 0 && verdict.value.fresh === 0, run: () => { publishing.value = true } }] : []),
    { label: t(`agents.test.run.${key}`, { cost: euro(testPrice.value), n: draft?.version ?? agent.value?.live }), icon: 'play', action: 'runTest', primary: (draft !== null && !current.value) || verdict.value.fresh > 0, loading: busy.value, run: () => void run() },
  ]
})
/** What is held against what; the agent in it is the way to its draft. */
const about = computed(() => {
  const { value } = test
  const key = value === undefined || value.version === value.against.version ? 'live' : shown.published.value ? 'published' : 'draft'
  return { path: `agents.test.about.${key}`, n: value?.version ?? agent.value?.live, live: value?.against.version }
})
/** Twenty or ten cells in a row beside the numbers, by the room there is; else the numbers stand under them. */
const [cell, score] = [44, 272]
const overview = useTemplateRef<HTMLElement>('overview')
const width = ref(0)
const perRow = computed(() => [20, 10].find((each) => width.value >= each * cell + 32 + score))
const narrow = computed(() => width.value > 0 && width.value < 10 * cell)
const repairs = computed(() => !loading.value && current.value && !shown.published.value)
let observer: ResizeObserver | undefined
watch(overview, (box) => {
  observer?.disconnect()
  if (box === null) return
  observer = new ResizeObserver(() => { width.value = box.clientWidth })
  observer.observe(box)
  width.value = box.clientWidth
}, { flush: 'post' })
onScopeDispose(() => observer?.disconnect())
const pane = computed<'main' | 'side'>({ get: () => (opened.value ? 'side' : 'main'), set: (next) => { if (next === 'main') shown.open.value = null } })
useShortcuts(() => t('agents.nav.tests'), () => (running.value ? [] : [
  { keys: 'j', label: t('agents.test.keys.next'), run: () => shown.step(1), repeat: true },
  { keys: 'k', label: t('agents.test.keys.previous'), run: () => shown.step(-1), repeat: true },
  { keys: 'n', label: t('agents.test.keys.worse'), run: () => shown.step(1, 'worse'), when: verdict.value.worse > 0 },
  ...(opened.value ? [{ keys: 'escape' as const, label: t('agents.test.keys.close'), run: () => { shown.open.value = null } }] : []),
]))
</script>

<template>
  <Page width="fill" data-page="tests.detail">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.test.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('agents.desk.failed.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="set === undefined" page kind="not-found" :title="t('agents.test.missing')"><template #action><Button :to="linkTo('tests')!">{{ t('agents.test.toList') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="set.name" :trail="[{ label: t('agents.nav.tests'), to: linkTo('tests')! }]" :actions="loading ? [] : actions">
        <template v-if="agent" #subtitle>
          <i18n-t :keypath="about.path" scope="global"><template #agent><RouterLink class="agent" :to="linkTo('agents.detail', { id: agent.id })!">{{ agent.name }}</RouterLink></template><template #n>{{ about.n }}</template><template #live>{{ about.live }}</template></i18n-t>
        </template>
      </PageHeader>
      <Panes v-model="pane" :main="{ label: set.name, min: 30 }" :side="{ label: t('agents.test.case'), size: 26, min: 20, max: 36, closes: true, of: shown.open.value ?? undefined }" covers="opened" remember="agents.test" @close="shown.open.value = null">
        <template #main>
          <div class="test" :data-says="says">
            <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
            <TestVerdict v-if="!loading" :shown="shown" />
            <!-- On a phone what to do next comes before the cells, beside them it stands under what it is about. -->
            <Suggestion v-if="repairs && narrow" :shown="shown" />
            <div ref="overview" class="overview" :style="perRow ? { gridTemplateColumns: `${perRow * cell}px minmax(${score}px, 26rem)` } : undefined">
              <TestGrid :shown="shown" :loading="loading" :columns="perRow ?? (width >= 10 * cell ? 10 : undefined)" />
              <TestScore v-if="!loading" :shown="shown" />
            </div>
            <template v-if="!loading">
              <Suggestion v-if="repairs && !narrow" :shown="shown" />
              <TestCases :shown="shown" />
            </template>
            <PublishDialog v-if="agent" v-model="publishing" :agent="agent.id" />
          </div>
        </template>
        <template v-if="opened && !loading" #side><CaseSide :key="opened.case.id" :shown="shown" :each="opened" /></template>
      </Panes>
    </template>
  </Page>
</template>

<style scoped>
.test { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); align-content: start; }
.refused { margin: 0; color: var(--ui-danger); }
.agent { color: inherit; text-decoration-color: var(--ui-border-strong); text-underline-offset: 3px; }
@media (hover: hover) { .agent:hover { color: var(--ui-ink); text-decoration-color: currentColor; } }
.overview { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-space-6) 32px; }
</style>
