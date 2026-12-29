<script setup lang="ts" generic="Row extends Happened | BillHappened">
// What happened to an invoice or a bill, a line per day: what, from which bank line, by whom. It stands beside
// the paper in a drawer, where Activity with a heading for each day would need twice the height.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { BillHappened, Happened } from '../state/history'
import { placeOf } from './places'
import { useWords } from './words'

defineProps<{ rows: readonly Row[]; says: (row: Row) => string }>()
defineSlots<{ /** In place of the words, for what can be pressed. */ default?: (props: { row: Row; words: string }) => unknown }>()
const { t } = useI18n()
const { date, time, person } = useWords()
</script>

<template>
  <section v-if="rows.length > 0">
    <h3>{{ t('accounting.history.title') }}</h3>
    <ol>
      <li v-for="(row, index) in rows" :key="index">
        <span class="day">{{ date(row.on) }}{{ 'at' in row && row.at ? ` ${time(row.at)}` : '' }}</span>
        <span><slot :row="row" :words="says(row)">{{ says(row) }}</slot><template v-if="row.what === 'paid' && row.from">, <RouterLink :to="placeOf.lines(row.from)">{{ t('accounting.history.fromBank') }}</RouterLink></template><template v-if="row.by">, {{ person(row.by) }}</template></span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-2); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-1); font-size: var(--ui-text-sm); }
li { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--ui-space-4); overflow-wrap: anywhere; }
@supports (grid-template-columns: subgrid) { ol { grid-template-columns: max-content minmax(0, 1fr); } li { grid-column: 1 / -1; grid-template-columns: subgrid; } }
.day { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
/* What can be pressed in it has the reach of a finger, and its line the height. */
@media (pointer: coarse) { li:has(a, button) { align-items: center; min-height: var(--ui-touch-min); } }
</style>
