<script setup lang="ts">
// The tests before this one: whoever changes a sentence and tests again wants to know whether it helped.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { compare, verdictOf, wasDraft } from '../rules/tests'
import { useStore } from '../store'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { state } = useStore()
const { euro, number, when } = useWords()
const { set, test } = props.shown

const columns = computed<TableColumn[]>(() => [
  { key: 'what', label: t('agents.test.before.tested'), wrap: true, phone: 'title' }, { key: 'at', label: t('agents.test.before.at'), phone: 'detail', figures: true },
  { key: 'worse', label: t('agents.change.worse'), align: 'end', phone: 'detail' }, { key: 'cost', label: t('agents.agent.runs.cost'), align: 'end', hideOnPhone: true }, { key: 'right', label: t('agents.test.score.right'), align: 'end', phone: 'figure' },
])
const rows = computed(() => state.value.tests.filter((each) => each.set === set.value?.id && each.state === 'done' && each.id !== test.value?.id).reverse().map((each) => {
  const { right, of, worse } = verdictOf(compare(state.value, each))
  return {
    id: each.id, at: when(each.startedAt), cost: euro(each.cost), worse: number(worse), right: t('agents.desk.of', { done: number(right), of: number(of) }),
    what: t(wasDraft(state.value, each) ? 'agents.agent.draft' : 'agents.agent.version', { n: each.version }),
  }
}))
</script>

<template>
  <section v-if="rows.length > 0">
    <h3>{{ t('agents.test.before.title') }}</h3>
    <Table :columns="columns" :rows="rows" row-key="id" :row-to="(row) => linkTo('tests.detail', { id: set!.id }, { test: row.id })" :caption="t('agents.test.before.title')" frameless density="compact" />
  </section>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
</style>
