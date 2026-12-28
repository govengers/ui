<script setup lang="ts">
// The sets of cases: how each agent did the last time, every case as a mark, and which draft waits for its test.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import AgentMark from '../parts/AgentMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { get } from '../rules/tables'
import { caseCount, compare, costOfTest, lastResult, liveOn, setupOf, workingOf } from '../rules/tests'
import { startOfDay } from '../rules/time'
import { useReading, useStore } from '../store'
import { useTesting } from './useTesting'

const { t } = useI18n()
const router = useRouter()
const { state } = useStore()
const { run: testAll } = useTesting()
const { date, euro, now, number, percent, time } = useWords()
const { loading, failed, retry } = useReading()
const refused = ref('')

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('agents.test.list.set'), wrap: true, phone: 'title' },
  { key: 'cells', label: t('agents.test.list.cases'), from: 66 },
  { key: 'right', label: t('agents.test.list.right'), align: 'end', phone: 'figure' },
  { key: 'version', label: t('agents.test.list.tested'), wrap: true, phone: 'detail' },
])
/** The day, of today the time; not broken inside. */
const moment = (at: number): string => (startOfDay(at) === startOfDay(now.value.getTime()) ? time(at) : date(at)).replace(/ /g, '\u00a0')
const rows = computed(() => state.value.sets.map((set) => {
  const agent = get(state.value, 'agents', set.agent)
  const result = lastResult(state.value, set)
  const test = state.value.tests.filter((each) => each.set === set.id && each.state === 'done').at(-1)
  const cases = test ? compare(state.value, test).map((each) => ({ ...each, right: each.draft?.right })) : liveOn(state.value, set).map((each) => ({ ...each, right: each.fresh ? undefined : each.live.right }))
  const untested = agent.draft !== null && agent.draft.tested === null
  return {
    id: set.id, set, agent, result, name: set.name,
    right: t('agents.desk.of', { done: number(result.right), of: number(result.of) }), share: percent(result.right / result.of, 0),
    version: t(result.version > agent.live ? 'agents.test.list.draft' : 'agents.test.list.version', { n: result.version, time: moment(result.at) }),
    cells: [{ key: 'all', cells: cases.map((each) => ({ key: each.case.id, label: `${each.case.n} ${each.case.title}`, state: each.right === undefined ? undefined : each.right ? 'right' : 'wrong' })) }],
    draft: agent.draft?.version ?? agent.live, untested, price: euro(costOfTest(workingOf(setupOf(agent)), caseCount(state.value, set.id)).cost),
  }
}))
type Row = (typeof rows.value)[number]
const states = computed(() => [{ key: 'wrong', label: t('agents.test.only.wrong'), icon: 'x' as const, tone: 'danger' as const }, { key: 'right', label: t('agents.test.only.same'), tone: 'success' as const }])
const without = computed(() => state.value.agents.filter((agent) => !state.value.sets.some((set) => set.agent === agent.id)))
async function run(row: Row): Promise<void> {
  refused.value = (await testAll(row.id))?.text ?? ''
  if (refused.value === '') await router.push(linkTo('tests.detail', { id: row.id })!)
}
</script>

<template>
  <Page data-page="tests.list">
    <PageHeader :title="t('agents.nav.tests')" :subtitle="t('agents.test.list.lead')" />
    <EmptyState v-if="failed" kind="failed" :title="t('agents.test.failed')" :description="t('agents.desk.failed.text')"><template #action><Button @click="retry">{{ t('agents.desk.failed.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="rows.length === 0" kind="first-use" :title="t('agents.test.empty.title')" :description="t('agents.test.empty.text')"><template #action><Button :to="linkTo('agents')!">{{ t('agents.agent.toList') }}</Button></template></EmptyState>
    <template v-else>
      <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
      <Table :columns="columns" :rows="loading ? [] : rows" row-key="id" :caption="t('agents.test.list.caption')" :loading="loading" :loading-rows="3" :row-to="(row) => linkTo('tests.detail', { id: row.id })">
        <template #cell-name="{ row }"><span class="set"><AgentMark :agent="row.agent" /><span><strong>{{ row.name }}</strong><span>{{ row.agent.name }}</span></span></span></template>
        <template #cell-cells="{ row }"><CellGrid show="cells" :label="row.name" :groups="row.cells" :states="states" /></template>
        <template #cell-right="{ row }"><strong>{{ row.right }}</strong></template>
        <template #actions="{ row }"><Button size="sm" :variant="row.untested ? 'primary' : 'secondary'" data-action="runTest" @click="run(row)">{{ t(row.untested ? 'agents.test.run.draft' : 'agents.test.run.now', { n: row.draft, cost: row.price }) }}</Button></template>
      </Table>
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
.set { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-3); align-items: start; }
.set > span:last-child { display: grid; min-inline-size: 0; }
strong { font-weight: var(--ui-weight-medium); }
strong + span { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.without { max-inline-size: var(--ui-content-max); }
h2 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.without p { margin: 0; color: var(--ui-ink-2); }
ul { margin: var(--ui-space-3) 0 0 calc(-1 * var(--ui-space-2)); padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-2); }
</style>
