<script setup lang="ts">
// The sets of cases: how the live version of each agent did the last time, every case as a mark, which draft waits for its test, and
// by name what is still answered wrong.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { changeMarks } from '../marks'
import AgentCell from '../parts/AgentCell.vue'
import AgentMark from '../parts/AgentMark.vue'
import { useWords } from '../parts/words'
import type { TestSet } from '../model'
import { linkTo } from '../routes'
import { get } from '../rules/tables'
import { caseCount, compare, costOfTest, lastBeside, liveAnswers, liveResult, setupOf, testsOn, verdictOf, wasDraft, workingOf } from '../rules/tests'
import { startOfDay } from '../rules/time'
import { useReading, useStore } from '../store'
import WrongCases from './WrongCases.vue'
import { useTesting } from './useTesting'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { state } = useStore()
const { run: testAll, busy } = useTesting()
const { date, euro, now, number, time } = useWords()
const { loading, failed, retry } = useReading()
/** Which test did not start, and why. */
const refused = ref('')

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('agents.test.list.set'), wrap: true, phone: 'title' },
  { key: 'cells', label: t('agents.test.list.cases'), from: 66 },
  { key: 'right', label: t('agents.test.list.right'), align: 'end', phone: 'figure' },
  { key: 'version', label: t('agents.test.list.tested'), wrap: true, phone: 'detail' },
])
/** The day, of today the time; not broken inside. */
const moment = (at: number): string => (startOfDay(at) === startOfDay(now.value.getTime()) ? time(at) : date(at)).replace(/ /g, '\u00a0')
/** A draft, or a test somebody stopped, says nothing about the version that works: it has a line of its own. */
function besideOf(set: TestSet): string {
  const test = lastBeside(state.value, set)
  if (test === undefined) return ''
  const { right, of, missed, tested } = verdictOf(compare(state.value, test))
  const what = t(wasDraft(state.value, test) ? 'agents.test.list.draft' : 'agents.test.list.version', { n: test.version, time: moment(test.startedAt) })
  return test.state === 'stopped' ? t('agents.test.list.stopped', { what, done: number(tested), of: number(of) }) : t('agents.test.list.came', { what, right: number(right), of: number(of - missed) })
}
const rows = computed(() => state.value.sets.map((set) => {
  const agent = get(state.value, 'agents', set.agent)
  const result = liveResult(state.value, set)
  const running = testsOn(state.value, set.id).find((each) => each.state === 'running')
  const untested = agent.draft !== null && agent.draft.tested === null
  return {
    id: set.id, set, agent, result, name: set.name,
    right: t('agents.desk.of', { done: number(result.right), of: number(result.of) }), wrong: result.of - result.right,
    version: t('agents.test.list.version', { n: result.version, time: moment(result.at) }), beside: besideOf(set),
    cells: [{ key: 'all', cells: liveAnswers(state.value, set).map(({ case: { id, n, title }, answer }) => ({ key: id, label: `${n} ${title}`, state: answer === null ? undefined : answer.right ? 'right' : 'wrong' })) }],
    untested, running: running && t('agents.test.list.running', { done: number(running.done), of: number(running.cases.length) }),
    go: t(untested ? 'agents.test.run.draft' : 'agents.test.run.now', { n: agent.draft?.version ?? agent.live, cost: euro(costOfTest(workingOf(setupOf(agent)), caseCount(state.value, set.id)).cost) }),
  }
}))
type Row = (typeof rows.value)[number]
const states = computed(() => [{ key: 'wrong', label: t('agents.test.only.wrong'), icon: changeMarks.wrong.icon, tone: 'warning' as const }, { key: 'right', label: t('agents.test.only.same'), tone: 'success' as const }])
const without = computed(() => state.value.agents.filter((agent) => !state.value.sets.some((set) => set.agent === agent.id)))
const starting = ref('')
async function run(row: Row): Promise<void> {
  if (busy.value) return
  starting.value = row.id
  const here = route.fullPath
  const why = await testAll(row.id)
  refused.value = why === null ? '' : `${row.name}: ${why.text}`
  // Whoever has gone somewhere else meanwhile stays there.
  if (refused.value === '' && route.fullPath === here) await router.push(linkTo('tests.detail', { id: row.id })!)
}
</script>

<template>
  <Page data-page="tests.list">
    <PageHeader :title="t('agents.nav.tests')" :subtitle="t('agents.test.list.lead')" />
    <EmptyState v-if="failed" kind="failed" :title="t('agents.test.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="rows.length === 0" kind="first-use" :title="t('agents.test.empty.title')" :description="t(state.agents.length === 0 ? 'agents.test.empty.text' : 'agents.test.empty.none')"><template #action><Button :to="linkTo('agents')!">{{ t('agents.agent.toList') }}</Button></template></EmptyState>
    <template v-else>
      <Table :columns="columns" :rows="loading ? [] : rows" row-key="id" :caption="t('agents.test.list.caption')" :loading="loading" :loading-rows="3" :row-to="(row) => linkTo('tests.detail', { id: row.id })">
        <template #cell-name="{ row }"><AgentCell :agent="row.agent" :title="row.name" :text="row.agent.name" /></template>
        <template #cell-cells="{ row }"><CellGrid show="cells" :label="row.name" :groups="row.cells" :states="states" /></template>
        <template #cell-right="{ row }"><strong>{{ row.right }}</strong><span v-if="row.wrong > 0" class="amiss">{{ t('agents.test.list.wrong', { n: number(row.wrong) }) }}</span><span v-if="row.result.missed > 0" class="missed">{{ t('agents.test.list.missed', { n: row.result.missed }, row.result.missed) }}</span><span v-if="row.result.fresh > 0" class="missed">{{ t('agents.test.list.fresh', { n: row.result.fresh }) }}</span></template>
        <template #cell-version="{ row }"><AgentCell :under="row.version" /><AgentCell v-if="row.beside" class="beside" :under="row.beside" /></template>
        <template #actions="{ row }">
          <Button v-if="row.running" size="sm" :to="linkTo('tests.detail', { id: row.id })!" :aria-label="`${row.running}: ${row.name}`">{{ row.running }}</Button>
          <Button v-else size="sm" :variant="row.untested ? 'primary' : 'secondary'" data-action="runTest" :loading="busy && starting === row.id" :disabled="busy && starting !== row.id" :aria-label="`${row.go}: ${row.name}`" @click="run(row)">{{ row.go }}</Button>
        </template>
      </Table>
      <!-- Under the sets: over them it would push another test, with another price, under the pointer that has just pressed. -->
      <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
      <WrongCases v-if="!loading" />
      <section v-if="!loading && without.length > 0" class="without">
        <h2>{{ t('agents.test.without.title', { n: without.length }, without.length) }}</h2>
        <p>{{ t('agents.test.without.text') }}</p>
        <ul><li v-for="agent in without" :key="agent.id"><Button size="sm" variant="ghost" :to="linkTo('agents.detail', { id: agent.id })!"><template #icon><AgentMark :agent="agent" /></template>{{ agent.name }}</Button></li></ul>
      </section>
    </template>
  </Page>
</template>

<style scoped>
.refused { margin: 0; color: var(--ui-danger); }
strong { font-weight: var(--ui-weight-medium); }
.amiss, .missed { display: block; font-size: var(--ui-text-xs); }
.beside { display: block; color: var(--ui-ink-2); }
.amiss { color: var(--ui-warning-ink); }
.missed { color: var(--ui-muted); }
.without { max-inline-size: var(--ui-content-max); }
h2 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.without p { margin: 0; color: var(--ui-ink-2); }
ul { margin: var(--ui-space-3) 0 0 calc(-1 * var(--ui-space-2)); padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-2); }
</style>
