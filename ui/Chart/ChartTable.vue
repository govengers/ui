<script setup lang="ts">
// The numbers of a Chart as a table, closed until somebody wants them: the exact values, and the way
// through the chart without a pointer and without arrow keys.
import { useI18n } from 'vue-i18n'
import Disclosure from '../Disclosure/Disclosure.vue'
import type { ChartCategory, ChartSeries } from './chart'

defineProps<{
  label: string
  /** The kind of category, "Day". */
  by?: string | undefined
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  /** The sum of each category, when the series stand on each other. */
  totals?: readonly string[] | undefined
  say: (series: ChartSeries, index: number) => string
  /** Undefined when nothing is picked here, null when nothing is picked yet. */
  picked?: string | null | undefined
}>()
const emit = defineEmits<{ pick: [key: string] }>()
const { t } = useI18n()
</script>

<template>
  <Disclosure quiet class="ui-chart-table">
    <!-- Several charts on a page each have one: which it is, is for those who do not see where it stands. -->
    <template #label>{{ t('ui.chartTable') }}<span class="ui-visually-hidden">: {{ label }}</span></template>
    <div class="ui-chart-table__box"><div class="ui-chart-table__scroll ui-fade-end" role="region" tabindex="0" :aria-label="label">
      <table>
        <thead>
          <tr>
            <th scope="col">{{ by ?? t('ui.chartCategory') }}</th>
            <th v-for="entry in series" :key="entry.key" scope="col">{{ entry.label }}</th>
            <th v-if="totals" scope="col">{{ t('ui.chartTotal') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(category, index) in categories" :key="category.key">
            <th scope="row">
              <button v-if="picked !== undefined" type="button" :aria-pressed="picked === category.key" @click="emit('pick', category.key)">{{ category.label }}</button>
              <template v-else>{{ category.label }}</template>
            </th>
            <td v-for="entry in series" :key="entry.key">{{ say(entry, index) }}</td>
            <td v-if="totals">{{ totals[index] }}</td>
          </tr>
        </tbody>
      </table>
    </div></div>
  </Disclosure>
</template>

<style scoped>
/* The twelve months of a year stand whole; what is longer fades where it goes on. The ring is that of the box around it, or it would fade as well. */
.ui-chart-table__scroll { max-height: 26rem; overflow: auto; overscroll-behavior: contain; }
.ui-chart-table__scroll:focus-visible { outline: none; }
.ui-chart-table__box:has(> :focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
table { width: 100%; border-collapse: collapse; }
:is(th, td) { padding: var(--ui-space-1) var(--ui-space-3); border-bottom: 1px solid var(--ui-chart-grid); text-align: end; white-space: nowrap; color: var(--ui-ink); font-weight: var(--ui-weight-normal); }
:is(th, td):first-child { padding-inline-start: 0; text-align: start; }
:is(th, td):last-child { padding-inline-end: 0; }
thead th { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
button { padding: 0; border: 0; background: none; color: var(--ui-link); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
button[aria-pressed="true"] { color: inherit; font-weight: var(--ui-weight-semibold); text-decoration: none; }
/* As high as a pointer needs it, and the row no higher for it. */
@media (pointer: fine) { button { min-width: 1.5rem; min-height: 1.5rem; margin-block: -0.1875rem; text-align: start; } }
@media (pointer: coarse) { button { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); text-align: start; } }
/* On paper a closed table is a line that cannot be pressed. */
@media print { .ui-chart-table:not([open]) { display: none; } }
</style>
