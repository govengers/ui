<script setup lang="ts">
// The record of destruction: what is gone, one line each, and who decided it.
import { printShortDay } from '../papers/print'
import type { DestructionSheet } from '../papers/types'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

defineProps<{ sheet: DestructionSheet }>()
</script>

<template>
  <Letterhead v-if="sheet.page === 1" from="velbrink" />
  <div class="body record" :class="{ next: sheet.page > 1 }">
    <template v-if="sheet.page === 1">
      <h2 data-block="title">Record of destruction {{ sheet.number }}</h2>
      <dl class="facts"><div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div></dl>
    </template>
    <p v-else class="running">Record of destruction {{ sheet.number }}, continued</p>
    <table v-if="sheet.rows.length > 0">
      <thead><tr><th>Number</th><th>Document</th><th class="num">Date</th><th>Rule</th></tr></thead>
      <tbody><tr v-for="row of sheet.rows" :key="row.id" :data-block="row.id"><td>{{ row.number }}</td><td>{{ row.title }}</td><td class="num">{{ printShortDay(row.date) }}</td><td>{{ row.rule }}</td></tr></tbody>
    </table>
    <template v-if="sheet.closing">
      <p class="closing" :data-block="sheet.closing.id">{{ sheet.closing.text }}</p>
      <Signature :name="sheet.by" /><p>{{ sheet.by }}, {{ printShortDay(sheet.date) }}</p>
    </template>
  </div>
  <FootLine from="velbrink" :page="sheet.page" :pages="sheet.pages" />
</template>

<style scoped>
.next { padding-block-start: calc(18 * var(--mm)); }
h2 { font-size: calc(19 * var(--pt)); margin-block-end: calc(4 * var(--mm)); }
.facts { justify-content: start; font-size: calc(9 * var(--pt)); margin-block-end: calc(6 * var(--mm)); }
.running { font-size: calc(8 * var(--pt)); margin-block-end: calc(4 * var(--mm)); }
table { font-size: calc(7.8 * var(--pt)); line-height: 1.25; }
th { color: var(--sheet-ink); border-block-end: calc(.8 * var(--pt)) solid var(--sheet-ink); }
td { padding-block: calc(.9 * var(--mm)); border-block-end: calc(.3 * var(--pt)) solid var(--ui-paper-line); }
td.num, th.num { padding-inline-end: calc(6 * var(--mm)); }
.closing { margin-block: calc(7 * var(--mm)) calc(3 * var(--mm)); }
</style>
