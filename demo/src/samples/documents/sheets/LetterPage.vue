<script setup lang="ts">
// A business letter, on whoever's paper it comes.
import type { LetterSheet } from '../papers/types'
import AddressWindow from './AddressWindow.vue'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

defineProps<{ sheet: LetterSheet }>()
</script>

<template>
  <Letterhead :from="sheet.from" />
  <div class="body">
    <AddressWindow :from="sheet.from" :to="sheet.to" :date="sheet.date" :facts="sheet.facts" />
    <h2 :data-block="sheet.subject.id">{{ sheet.subject.text }}</h2>
    <p>{{ sheet.salutation }}</p>
    <p v-for="text of sheet.body" :key="text.id" :data-block="text.id">{{ text.text }}</p>
    <table v-if="sheet.table">
      <thead><tr><th v-for="(head, index) of sheet.table.head" :key="head" :class="{ num: index > 0 }">{{ head }}</th></tr></thead>
      <tbody>
        <tr v-for="row of sheet.table.rows" :key="row.id" :data-block="row.id" :class="{ total: /^(Total|Still to pay)$/.test(row.cells[0]!) }"><td v-for="(cell, index) of row.cells" :key="index" :class="{ num: index > 0 }">{{ cell }}</td></tr>
      </tbody>
    </table>
    <p v-for="text of sheet.after" :key="text.id" :data-block="text.id">{{ text.text }}</p>
    <div class="closing">
      <p>{{ sheet.closing }}</p>
      <Signature :name="sheet.signature.name" />
      <p data-block="signature">{{ sheet.signature.name }}<template v-if="sheet.signature.role"><br>{{ sheet.signature.role }}</template></p>
      <p v-if="sheet.enclosures" class="enclosures">Enclosed: {{ sheet.enclosures }}</p>
    </div>
  </div>
  <FootLine :from="sheet.from" />
</template>

<style scoped>
.body > p { margin-block-end: calc(3.5 * var(--mm)); max-inline-size: calc(155 * var(--mm)); }
h2 { font-size: 1.12em; margin-block: calc(3 * var(--mm)) calc(7 * var(--mm)); inline-size: fit-content; }
table { margin-block: calc(2 * var(--mm)) calc(6 * var(--mm)); }
th { font-size: .86em; color: var(--sheet-ink); border-block-end: calc(.8 * var(--pt)) solid var(--sheet-ink); }
td { border-block-end: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.total td { font-weight: 700; border-block-end: calc(.8 * var(--pt)) solid var(--sheet-ink); }
.closing { margin-block-start: calc(7 * var(--mm)); }
.enclosures { margin-block-start: calc(7 * var(--mm)); font-size: .88em; }
</style>
