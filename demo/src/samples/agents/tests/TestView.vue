<script setup lang="ts">
// Is the changed agent good enough to go live? First the answer, never without what got worse; then every
// case at once, those that need a look by name, and the sentence that would repair them.
import { computed, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useMedia } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useAct } from '../act'
import PublishDialog from '../parts/PublishDialog.vue'
import { useWide } from '../parts/media'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { useReading } from '../store'
import CaseSide from './CaseSide.vue'
import TestCases from './TestCases.vue'
import TestGrid from './TestGrid.vue'
import TestHead from './TestHead.vue'
import TestScore from './TestScore.vue'
import TestVerdict from './TestVerdict.vue'
import TestsBefore from './TestsBefore.vue'
import Suggestion from './Suggestion.vue'
import { useTest } from './useTest'
import { useTesting } from './useTesting'

const { t } = useI18n()
const route = useRoute()
const { act } = useAct()
const { run: testAll, busy } = useTesting()
const { euro } = useWords()
const { loading, failed, retry } = useReading()
const id = computed(() => String(route.params['id']))
const shown = useTest(() => id.value)
const { set, agent: open, test, current, says, verdict, opened } = shown
const { agent, stand, testPrice } = open

const wide = useWide('48rem')
const refused = ref('')
const publishing = ref(false)
const running = computed(() => test.value?.state === 'running')
async function run(): Promise<void> {
  shown.toLast()
  refused.value = (await testAll(id.value))?.text ?? ''
}
const stop = async (): Promise<void> => { refused.value = (await act('stopTest', { test: test.value!.id }))?.text ?? '' }
/** Cases nobody knows the answer to yet, or that do not count any more: the next step is one more test, which the repair brings along. */
const unknown = computed(() => verdict.value.fresh + verdict.value.missed + verdict.value.out > 0)
/** The one step there is: test what has not been, or not wholly; repair, which stands with what is wrong; publish. */
const next = computed<'test' | 'repair' | 'publish' | undefined>(() => {
  const isDraft = (agent.value?.draft ?? null) !== null
  if (running.value) return undefined
  if (isDraft && (!current.value || stand.value !== 'tested')) return 'test'
  if (shown.suggestion.value !== null) return 'repair'
  return unknown.value ? 'test' : isDraft ? 'publish' : undefined
})
const actions = computed<PageAction[]>(() => {
  if (running.value) return [{ label: t('agents.test.stop'), icon: 'circle-stop', action: 'stopTest', run: () => void stop() }]
  const draft = agent.value?.draft ?? null
  const may = stand.value === 'tested' && current.value
  const key = draft === null ? 'live' : current.value ? 'again' : 'draft'
  // Publishing always stands last: it does not change places with the test when there is something to repair. On a phone one
  // of them has room and the other is behind the dots: there the one that comes next stands first.
  const all: PageAction[] = [
    { label: t(`agents.test.run.${key}`, { cost: euro(testPrice.value), n: draft?.version ?? agent.value?.live }), icon: 'play', action: 'runTest', primary: next.value === 'test', loading: busy.value, run: () => void run() },
    ...(may ? [{ label: t('agents.agent.publish.open', { n: draft!.version }), icon: 'git-merge' as const, action: 'publishDraft', primary: next.value === 'publish' && verdict.value.worse === 0, run: () => { publishing.value = true } }] : []),
  ]
  return !wide.value && next.value === 'publish' ? all.reverse() : all
})
/** Twenty or ten cells in a row beside the numbers, by the room there is; else the numbers stand under them, on a phone under the cases. */
const isTouch = useMedia('(pointer: coarse)')
/** A cell with the gap after it: 40 px, on touch 44, and 4 between two. */
const cell = computed(() => (isTouch.value ? 48 : 44))
const score = 272
const overview = useTemplateRef<HTMLElement>('overview')
const width = ref(0)
const perRow = computed(() => [20, 10].find((each) => width.value >= each * cell.value + 32 + score))
const narrow = computed(() => width.value > 0 && width.value < 10 * cell.value)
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
  <Page width="fill" data-page="tests.detail" :data-next="next" :data-title="set && opened ? `${opened.case.n} ${opened.case.title}, ${set.name}` : undefined">
    <EmptyState v-if="failed" page kind="failed" :title="t('agents.test.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="set === undefined" page kind="not-found" :title="t('agents.test.missing')"><template #action><Button :to="linkTo('tests')!">{{ t('agents.test.toList') }}</Button></template></EmptyState>
    <template v-else>
      <!-- On a phone it goes away with what is read; the cases need the room. -->
      <TestHead v-if="wide" :shown="shown" :actions="loading ? [] : actions" />
      <Panes v-model="pane" :main="{ label: set.name, min: 30 }" :side="{ label: t('agents.test.case'), size: 26, min: 20, max: 36, closes: true, of: shown.open.value ?? undefined }" covers="opened" remember="agents.test" @close="shown.open.value = null">
        <template #main>
          <div class="test" :data-says="says">
            <TestHead v-if="!wide" :shown="shown" :actions="loading ? [] : actions" />
            <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
            <TestVerdict v-if="!loading" :shown="shown" />
            <!-- On a phone what to do next comes before the cells, beside them it stands under what it is about. -->
            <Suggestion v-if="!loading && narrow" :shown="shown" />
            <div ref="overview" class="overview" :style="perRow ? { gridTemplateColumns: `${perRow * cell}px minmax(${score}px, 1fr)` } : undefined">
              <TestGrid :shown="shown" :loading="loading" :columns="perRow ?? (width >= 10 * cell ? 10 : undefined)" />
              <TestScore v-if="!loading && !narrow" :shown="shown" />
            </div>
            <template v-if="!loading">
              <Suggestion v-if="!narrow" :shown="shown" />
              <TestCases :shown="shown" />
              <TestScore v-if="narrow" :shown="shown" />
              <TestsBefore v-if="!running" :shown="shown" />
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
.overview { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-space-6) var(--ui-space-8); }
</style>
