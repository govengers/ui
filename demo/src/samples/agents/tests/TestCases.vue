<script setup lang="ts">
// The cases that need a look, the newly wrong ones first: what would be right, what the live version says, what
// the draft says. Beside a chosen outcome of the grid it lists that one.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { useAct } from '../act'
import { changeMarks } from '../marks'
import type { Compared } from '../rules/tests'
import { useStore } from '../store'
import { useResultWords } from './resultWords'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const { alone, listed, says, verdict, open, outcome, set, test, agent: owner, published } = props.shown
const { amount, how } = useResultWords()
const measure = computed(() => set.value!.measure)
const refused = ref('')

const columns = computed<TableColumn[]>(() => [
  { key: 'n', label: t('agents.test.cases.n'), width: '3rem', figures: true, hideOnPhone: true },
  { key: 'title', label: t('agents.test.cases.case'), wrap: true, phone: 'title' },
  { key: 'right', label: t('agents.test.cases.right'), align: 'end' },
  { key: 'before', label: t('agents.agent.version', { n: test.value?.against.version ?? owner.agent.value!.live }), align: 'end', ...(alone.value ? { phone: 'figure' as const } : {}) },
  ...(alone.value ? [] : [{ key: 'after', label: t(published.value ? 'agents.agent.version' : 'agents.agent.draft', { n: test.value!.version }), align: 'end' as const, phone: 'figure' as const }]),
])
interface Row { id: string; n: number; title: string; right: string; each: Compared; change: string }
const rows = computed<Row[]>(() => listed.value.flatMap(({ change, cases }) => cases.map((each) => ({ id: each.case.id, n: each.case.n, title: each.case.title, right: amount(measure.value, each.case.right), each, change }))))
const groups = computed(() => listed.value.map(({ change }) => ({ key: change, label: t(alone.value && change !== 'missed' && change !== 'open' ? `agents.test.only.${change}` : changeMarks[change].word) })))
/** All of them are right only where all of them were asked. */
const none = computed(() => (outcome.value !== null ? t('agents.test.cases.noneOf') : says.value === 'stopped' ? t('agents.test.cases.noneYet', { n: verdict.value.tested }, verdict.value.tested) : t('agents.test.cases.none')))
const out = computed(() => state.value.cases.filter((each) => each.set === set.value!.id && each.leftOut !== null))
const back = async (id: string): Promise<void> => { refused.value = (await act('leaveOutCase', { case: id, reason: null }))?.text ?? '' }
</script>

<template>
  <section v-if="says !== 'running'" class="cases">
    <Table v-if="rows.length > 0" v-model:current="open" :columns="columns" :rows="rows" row-key="id" group-by="change" :groups="groups" :caption="t('agents.test.cases.caption')" frameless>
      <template #cell-before="{ row }"><span v-if="!row.each.fresh && !(alone && row.each.change === 'missed')" class="answer" :data-wrong="row.each.live.right ? undefined : row.change"><span v-if="how(measure, row.each.live)" class="how">{{ how(measure, row.each.live) }}</span>{{ amount(measure, row.each.live.amount) }}</span></template>
      <template #cell-after="{ row }"><span v-if="row.each.draft" class="answer" :data-wrong="row.each.draft.right ? undefined : row.change"><span v-if="how(measure, row.each.draft)" class="how">{{ how(measure, row.each.draft) }}</span>{{ amount(measure, row.each.draft.amount) }}</span></template>
    </Table>
    <p v-else class="none">{{ none }}</p>
    <div v-if="out.length > 0" class="out">
      <h3>{{ t('agents.test.cases.out', { n: out.length }, out.length) }}</h3>
      <p v-for="each in out" :key="each.id"><span>{{ each.n }} {{ each.title }}: {{ each.leftOut }}</span><Button size="sm" variant="ghost" data-action="leaveOutCase" @click="back(each.id)">{{ t('agents.test.cases.back') }}</Button></p>
      <p v-if="refused" class="refused" role="alert">{{ refused }}</p>
    </div>
  </section>
</template>

<style scoped>
.cases { display: grid; gap: var(--ui-space-5); min-inline-size: 0; }
.how { margin-inline-end: var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); color: var(--ui-muted); }
[data-wrong] { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
[data-wrong="worse"] { color: var(--ui-danger); }
.none { margin: 0; color: var(--ui-muted); }
.out { display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
h3 { margin: 0; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.out p { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--ui-space-3); color: var(--ui-ink-2); }
.out .refused { color: var(--ui-danger); }
</style>
