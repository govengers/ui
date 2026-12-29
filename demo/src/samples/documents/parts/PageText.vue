<script setup lang="ts">
// What stands on the pages as running text, for whoever reads on a phone or has it read out: a row of
// figures says what they are only under its columns, so a table stays a table.
import { computed } from 'vue'
import type { Block } from '../papers'

const props = defineProps<{ blocks: readonly Block[] }>()
type Table = { head: string[]; rows: (Block & { cells: string[] })[] }
const parts = computed(() => {
  const all: (Block | Table)[] = []
  for (const block of props.blocks) {
    const { cells, head } = block
    const last = all.at(-1)
    if (cells === undefined) all.push(block)
    else if (last === undefined || !('rows' in last) || (head !== undefined && head.join() !== last.head.join())) all.push({ head: head ?? [], rows: [{ ...block, cells }] })
    else last.rows.push({ ...block, cells })
  }
  return all
})
const isFigure = (cell: string): boolean => /^[\u2212-]?\d[\d.,]*$/.test(cell)
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <div v-if="'rows' in part" class="table" lang="en">
      <table>
        <thead><tr><th v-for="(name, column) in part.head" :key="column" scope="col" :class="{ figure: isFigure(part.rows[0]!.cells[column]!) }">{{ name }}</th></tr></thead>
        <tbody><tr v-for="row in part.rows" :key="row.id" :data-mark="row.id"><td v-for="(cell, column) in row.cells" :key="column" :class="{ figure: isFigure(cell) }">{{ cell }}</td></tr></tbody>
      </table>
    </div>
    <component :is="part.heading ? 'h3' : 'p'" v-else lang="en" :data-mark="part.id"><template v-if="part.label"><span class="label">{{ part.label }}</span> {{ part.text.slice(part.label.length + 1) }}</template><template v-else>{{ part.text }}</template></component>
  </template>
</template>

<style scoped>
.table { margin-block: var(--ui-space-3); overflow-x: auto; }
table { border-collapse: collapse; font-size: var(--ui-text-sm); }
th, td { padding: var(--ui-space-1) var(--ui-space-3) var(--ui-space-1) 0; border-block-end: 1px solid var(--ui-border); text-align: start; vertical-align: baseline; }
th { color: var(--ui-ink-2); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); vertical-align: bottom; }
.figure { font-variant-numeric: tabular-nums; text-align: end; }
:is(th, td):last-child { padding-inline-end: 0; }
.label { display: block; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* Seven columns of a temperature log fit on a phone. */
@container (max-width: 30rem) { :is(th, td):not(:last-child) { padding-inline-end: var(--ui-space-2); } table { inline-size: 100%; } th { hyphens: auto; } }
</style>
