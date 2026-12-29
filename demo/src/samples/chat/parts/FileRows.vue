<script setup lang="ts">
// The beginning of a file that is a table: its head and the first rows, and how many there are.
import { useI18n } from 'vue-i18n'
import { formatNumber } from '../../../../../ui/format'
import type { Rows } from '../pictures'

defineProps<{ rows: Rows }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="rows">
    <table>
      <thead><tr><th v-for="name in rows.head" :key="name" scope="col">{{ name }}</th></tr></thead>
      <tbody><tr v-for="row in rows.rows" :key="row.join()"><td v-for="(cell, at) in row" :key="at">{{ cell }}</td></tr></tbody>
    </table>
    <p>{{ t('chat.file.rows', { shown: rows.rows.length, all: formatNumber(rows.count, locale) }) }}</p>
  </div>
</template>

<style scoped>
.rows { width: 100%; overflow-x: auto; background: var(--ui-paper); color: var(--ui-on-paper); box-shadow: 0 0 0 1px var(--ui-paper-line); }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; }
:is(th, td) { padding: var(--ui-space-2); border-block-end: 1px solid var(--ui-paper-line); text-align: end; white-space: nowrap; }
th { font-weight: var(--ui-weight-medium); white-space: normal; vertical-align: bottom; }
:is(th, td):first-child { text-align: start; }
p { margin: 0; padding: var(--ui-space-2); font-size: var(--ui-text-xs); }
</style>
