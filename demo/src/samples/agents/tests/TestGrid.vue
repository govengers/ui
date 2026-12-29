<script setup lang="ts">
// Every case as a cell, in the order of its number, ten or twenty in a row where there is room, so that a case is
// found by its number and stands in the same place in every test. The names stand in the list under it; only while
// the test runs, when there is no list yet, the grid says itself what went wrong.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CellGrid from '../../../../../ui/CellGrid/CellGrid.vue'
import type { Cell, CellState } from '../../../../../ui/CellGrid/cells'
import { changeMarks } from '../marks'
import type { Change } from '../rules/tests'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest; loading: boolean; columns: number | undefined }>()
const { t } = useI18n()
const { alone, compared, outcome, open, says, set, verdict } = props.shown

const missed = computed(() => (verdict.value.missed > 0 ? (['missed'] as const) : []))
const states = computed<CellState[]>(() => [...(alone.value ? (['wrong', 'same'] as const) : (['worse', 'wrong', 'better', 'same'] as const)), ...missed.value].map((key) => ({
  key, label: t(alone.value && key !== 'missed' ? `agents.test.only.${key}` : changeMarks[key].word), ...(key === 'same' ? {} : { icon: changeMarks[key].icon, tone: changeMarks[key].tone as CellState['tone'] }),
})))
// A cell that has not changed keeps its object, or the grid would draw all of them for each result that comes in.
const kept = new Map<string, Cell>()
const cells = computed(() => compared.value.map((each): Cell => {
  const state = each.change === 'open' ? undefined : each.change
  const before = kept.get(each.case.id)
  if (before?.state === state && before?.label === `${each.case.n} ${each.case.title}`) return before
  const cell: Cell = { key: each.case.id, label: `${each.case.n} ${each.case.title}`, text: String(each.case.n), state }
  kept.set(each.case.id, cell)
  return cell
}))
</script>

<template>
  <CellGrid
    :model-value="open" :state="outcome === 'open' ? '' : outcome" :label="set?.name ?? ''" :groups="[{ key: 'all', cells: loading ? [] : cells, columns }]" :states="states" :loading="loading" :loading-cells="compared.length || 40"
    :names="says === 'running'"
    @update:model-value="open = $event" @update:state="outcome = $event === '' ? 'open' : $event as Change | null"
  />
</template>
