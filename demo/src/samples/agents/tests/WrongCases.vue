<script setup lang="ts">
// What the live versions still get wrong, over all sets by name: the case, the right answer and the one it gives. This is
// where the next line of somebody's instructions comes from, so a press opens the case with both answers.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import type { TestSet } from '../model'
import { linkTo } from '../routes'
import { liveAnswers, liveDone, testsOn } from '../rules/tests'
import { useStore } from '../store'
import { useResultWords } from './resultWords'
import { known } from './useTest'

const { t } = useI18n()
const { state } = useStore()
const { amount, how } = useResultWords()

const columns = computed<TableColumn[]>(() => [
  { key: 'title', label: t('agents.test.cases.case'), wrap: true, phone: 'title' },
  { key: 'right', label: t('agents.test.cases.right'), align: 'end', phone: 'detail' },
  { key: 'given', label: t('agents.test.cases.given'), align: 'end', phone: 'figure' },
])
/** The case in the test these answers come from, also when another one was begun and stopped since. */
function testOf(set: TestSet): Record<string, string> {
  const done = liveDone(state.value, set)
  return done === testsOn(state.value, set.id).at(-1) ? {} : { test: done?.id ?? known }
}
/** What goes out without anybody looking stands first. */
const rows = computed(() => state.value.sets.flatMap((set) => liveAnswers(state.value, set).flatMap(({ case: { id, n, title, right }, answer }) => (answer === null || answer.right ? [] : [
  { id, n, title, set: set.id, goes: set.measure !== 'section' && !answer.asked, query: { case: String(n), ...testOf(set) }, right: amount(set.measure, right), given: amount(set.measure, answer.amount), how: how(set.measure, answer) },
])).sort((left, right) => Number(right.goes) - Number(left.goes))))
const groups = computed(() => state.value.sets.map(({ id, name }) => ({ key: id, label: name })).filter(({ key }) => rows.value.some((row) => row.set === key)))
const heading = computed(() => t('agents.test.wrong', { n: rows.value.length }, rows.value.length))
</script>

<template>
  <Table v-if="rows.length > 0" class="wrong" :columns="columns" :rows="rows" row-key="id" group-by="set" :groups="groups" :caption="heading" :row-to="(row) => linkTo('tests.detail', { id: row.set }, row.query)">
    <template #toolbar><h2>{{ heading }}</h2></template>
    <template #cell-given="{ row }"><span class="given"><span v-if="row.how" class="how" :data-goes="row.goes || undefined">{{ row.how }}</span>{{ row.given }}</span></template>
  </Table>
</template>

<style scoped>
h2 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.given { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
.how { margin-inline-end: var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
/* Money that nobody is asked about. */
.how[data-goes] { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
</style>
