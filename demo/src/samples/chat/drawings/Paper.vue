<script setup lang="ts">
// A page of an ordinary document, in points and millimetres of the paper (`--pt`, `--mm` of PagePaper):
// letterhead, title, and whatever data/papers.ts says stands on it. Papers are printed in English.
import { computed } from 'vue'
import { papers, totalOf } from '../data/papers'
import type { Id } from '../types'

const props = withDefaults(defineProps<{ of: Id; page?: number }>(), { page: 1 })
const paper = computed(() => papers[props.of]!)
const money = (cents: number): string => (cents / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })
</script>

<template>
  <div class="paper">
    <header :data-again="page > 1 || undefined"><strong>{{ paper.from }}</strong><span>{{ page > 1 ? paper.title : paper.address }}</span></header>
    <div v-if="page === 1" class="top"><p class="title">{{ paper.title }}</p><p>{{ paper.date }}</p></div>
    <template v-for="(block, index) in paper.pages[page - 1]" :key="index">
      <p v-if="block.kind === 'heading' || block.kind === 'text' || block.kind === 'note'" :class="block.kind">{{ block.text }}</p>
      <dl v-else-if="block.kind === 'facts'"><div v-for="[name, value] in block.facts" :key="name"><dt>{{ name }}</dt><dd>{{ value }}</dd></div></dl>
      <table v-else-if="block.kind === 'table'">
        <thead><tr><th v-for="name in block.head" :key="name">{{ name }}</th></tr></thead>
        <tbody><tr v-for="row in block.rows" :key="row.join()"><td v-for="(cell, at) in row" :key="at">{{ cell }}</td></tr></tbody>
      </table>
      <table v-else-if="block.kind === 'sum'" class="sum">
        <tbody><tr v-for="line in block.lines" :key="line.what"><td>{{ line.what }}</td><td>{{ line.count }}</td><td>{{ line.each === undefined ? '' : money(line.each) }}</td><td>{{ money(line.amount) }}</td></tr></tbody>
        <tfoot><tr><td colspan="3">{{ block.total }}</td><td>{{ money(totalOf(block.lines)) }}</td></tr></tfoot>
      </table>
      <ol v-else class="labels"><li v-for="label in block.labels" :key="label.number"><b>{{ label.number }}</b><span><strong>{{ label.title }}</strong><br>{{ label.text }}</span></li></ol>
    </template>
    <footer><span>{{ paper.from }}, {{ paper.address }}</span><span v-if="paper.pages.length > 1">{{ page }} / {{ paper.pages.length }}</span></footer>
  </div>
</template>

<style scoped>
.paper { display: flex; flex-direction: column; box-sizing: border-box; block-size: 100%; padding: calc(18 * var(--mm)) calc(18 * var(--mm)) calc(12 * var(--mm)) calc(22 * var(--mm)); color: var(--ui-on-paper); font-family: var(--ui-font-sans); font-size: calc(10 * var(--pt)); font-variant-numeric: lining-nums tabular-nums; line-height: 1.45; }
p, dl, dd, ol { margin: 0; padding: 0; }
header { display: flex; align-items: baseline; justify-content: space-between; padding-block-end: calc(4 * var(--mm)); border-block-end: calc(1.2 * var(--pt)) solid currentcolor; font-size: calc(8 * var(--pt)); }
header strong { font-size: calc(15 * var(--pt)); }
header[data-again] { border-block-end-width: calc(0.5 * var(--pt)); }
header[data-again] strong { font-size: inherit; }
.top { padding-block: calc(16 * var(--mm)) calc(7 * var(--mm)); }
.title { font-size: calc(17 * var(--pt)); font-weight: 600; line-height: 1.25; text-wrap: balance; }
.heading { margin-block: calc(6 * var(--mm)) calc(1.5 * var(--mm)); font-size: calc(11.5 * var(--pt)); font-weight: 600; }
.text, .note { max-inline-size: calc(140 * var(--mm)); margin-block-end: calc(3 * var(--mm)); text-wrap: pretty; }
.note { font-size: calc(8.5 * var(--pt)); }
dl { display: grid; gap: calc(1.2 * var(--mm)); margin-block-end: calc(5 * var(--mm)); }
dl > div { display: grid; grid-template-columns: calc(34 * var(--mm)) minmax(0, 1fr); }
table { inline-size: 100%; margin-block-end: calc(5 * var(--mm)); border-collapse: collapse; }
:is(th, td) { padding: calc(1.6 * var(--mm)) calc(4 * var(--mm)) calc(1.6 * var(--mm)) 0; border-block-end: calc(0.4 * var(--pt)) solid var(--ui-paper-line); text-align: start; vertical-align: top; }
th { font-size: calc(8.5 * var(--pt)); font-weight: 400; }
:is(th, td):first-child { inline-size: 40%; }
.sum td:first-child { inline-size: 55%; }
.sum td:not(:first-child) { text-align: end; white-space: nowrap; }
:is(th, td):last-child { padding-inline-end: 0; }
tfoot td { border-block-end: 0; border-block-start: calc(1 * var(--pt)) solid currentcolor; font-size: calc(11.5 * var(--pt)); font-weight: 600; }
.labels { display: grid; gap: calc(4 * var(--mm)); margin-block-end: calc(6 * var(--mm)); list-style: none; }
.labels li { display: grid; grid-template-columns: calc(14 * var(--mm)) minmax(0, 1fr); align-items: center; padding: calc(4 * var(--mm)) calc(6 * var(--mm)); border: calc(0.6 * var(--pt)) solid currentcolor; font-size: calc(9.5 * var(--pt)); line-height: 1.35; }
.labels b { font-size: calc(18 * var(--pt)); }
.labels strong { font-size: calc(12 * var(--pt)); }
footer { display: flex; justify-content: space-between; margin-block-start: auto; padding-block-start: calc(3 * var(--mm)); font-size: calc(7.5 * var(--pt)); }
</style>
