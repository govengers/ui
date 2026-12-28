<script setup lang="ts">
// Two versions of a table in one table: a column that came is a column here, not a word behind every row.
import { useI18n } from 'vue-i18n'
import type { ComparedTable } from '../rules/compareTables'

defineProps<{ table: ComparedTable; label: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="changes">
    <table>
      <caption class="ui-visually-hidden">{{ label }}</caption>
      <thead>
        <tr><th v-for="head in table.heads" :key="head.name" scope="col" :data-end="head.end || undefined"><component :is="head.fate === 'new' ? 'ins' : head.fate === 'gone' ? 'del' : 'span'">{{ head.name }}</component></th></tr>
      </thead>
      <tbody>
        <tr v-for="row in table.rows" :key="row.name" :data-strong="row.strong || undefined">
          <component :is="at === 0 ? 'th' : 'td'" v-for="(cell, at) in row.cells" :key="table.heads[at]!.name" :scope="at === 0 ? 'row' : undefined" :data-end="table.heads[at]!.end || undefined">
            <template v-if="cell.fate === 'same'">{{ cell.after }}</template>
            <del v-if="cell.fate === 'gone' || cell.fate === 'changed'"><span class="ui-visually-hidden">{{ t('ui.diffRemoved') }}: </span>{{ cell.before }}</del>
            <ins v-if="cell.fate === 'new' || cell.fate === 'changed'"><span class="ui-visually-hidden">{{ t('ui.diffAdded') }}: </span>{{ cell.after }}</ins>
          </component>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* It has the lines of the document it stands in for, so that only what is marked is new. */
.changes { max-inline-size: 100%; overflow-x: auto; }
table { inline-size: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
th, td { padding-block: var(--ui-space-2); padding-inline: 0 var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: start; white-space: nowrap; }
:is(th, td):last-child { padding-inline-end: 0; }
[data-end] { text-align: end; }
thead th { color: var(--ui-ink-2); font-weight: var(--ui-weight-normal); }
tbody th { font-weight: inherit; }
[data-strong] > :is(th, td) { font-weight: var(--ui-weight-semibold); }
/* The marks of Diff. */
ins, del { padding-inline: 0.2em; border-radius: var(--ui-radius-sm); }
ins { background: color-mix(in srgb, var(--ui-success) 24%, transparent); text-decoration: underline 2px var(--ui-success); text-underline-offset: 0.2em; }
del { background: color-mix(in srgb, var(--ui-danger) 24%, transparent); text-decoration: line-through 1px var(--ui-danger); }
del + ins { margin-inline-start: 0.2em; }
</style>
