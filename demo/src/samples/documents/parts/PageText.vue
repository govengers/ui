<script setup lang="ts">
// What stands on the pages as running text, for whoever reads on a phone or has it read out: a row of
// figures says what they are only under its columns, so a table stays a table.
import { computed } from 'vue'
import type { Block } from '../papers'

const props = defineProps<{ blocks: readonly Block[] }>()
/** "Hall 1, −22 °C, lowest" and "…, highest" have one name over two columns: seven of them fit on a phone. */
type Name = { text: string; under: string[] }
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
function namesOf(head: readonly string[]): Name[] {
  const names: Name[] = []
  for (const text of head) {
    const [, over, under] = /^(.+), ([^,]+)$/.exec(text) ?? []
    if (over !== undefined && names.at(-1)?.text === over) names.at(-1)!.under.push(under!)
    else names.push(over !== undefined && head.filter((other) => other.startsWith(`${over}, `)).length > 1 ? { text: over, under: [under!] } : { text, under: [] })
  }
  return names
}
const isFigure = (cell: string): boolean => /^[\u2212-]?\d[\d.,]*$/.test(cell)
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <div v-if="'rows' in part" class="table" lang="en">
      <table>
        <thead v-if="namesOf(part.head).some(({ under }) => under.length > 0)">
          <tr><th v-for="{ text, under } in namesOf(part.head)" :key="text" :rowspan="under.length === 0 ? 2 : undefined" :colspan="under.length || undefined" :scope="under.length === 0 ? 'col' : 'colgroup'" :class="{ over: under.length > 0 }">{{ text }}</th></tr>
          <tr><template v-for="{ text, under } in namesOf(part.head)" :key="text"><th v-for="name in under" :key="name" scope="col" class="figure">{{ name }}</th></template></tr>
        </thead>
        <thead v-else><tr><th v-for="(name, column) in part.head" :key="column" scope="col" :class="{ figure: isFigure(part.rows[0]!.cells[column]!) }">{{ name }}</th></tr></thead>
        <tbody><tr v-for="row in part.rows" :key="row.id" :data-mark="row.id"><td v-for="(cell, column) in row.cells" :key="column" :class="{ figure: isFigure(cell) }">{{ cell }}</td></tr></tbody>
      </table>
    </div>
    <component :is="part.heading ? 'h3' : 'p'" v-else lang="en" :data-mark="part.id"><template v-if="part.label"><span class="label">{{ part.label }}</span> {{ part.text.slice(part.label.length + 1) }}</template><template v-else>{{ part.text }}</template></component>
  </template>
</template>

<style scoped>
.table { margin-block: var(--ui-space-3); }
table { border-collapse: separate; border-spacing: 0; font-size: var(--ui-text-sm); }
/* A month of figures is longer than a phone: what they are stays at the top. So the box around the text scrolls to the side for a wide one, too, and not a box of its own. */
thead { position: sticky; inset-block-start: calc(-1 * var(--ui-space-6)); z-index: 1; background: var(--ui-surface); }
@container (max-width: 40rem) { thead { inset-block-start: calc(-1 * var(--ui-space-3)); } }
th, td { padding: var(--ui-space-1) var(--ui-space-3) var(--ui-space-1) 0; border-block-end: 1px solid var(--ui-border); text-align: start; vertical-align: baseline; }
th { color: var(--ui-ink-2); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); vertical-align: bottom; }
/* As wide as its two columns, with a gap to the next pair. */
.over { text-align: center; border-block-end-color: transparent; }
.figure { font-variant-numeric: tabular-nums; text-align: end; }
:is(th, td):last-child { padding-inline-end: 0; }
.label { display: block; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
@container (max-width: 30rem) { :is(th, td):not(:last-child) { padding-inline-end: var(--ui-space-2); } table { inline-size: 100%; } th { hyphens: auto; } }
</style>
