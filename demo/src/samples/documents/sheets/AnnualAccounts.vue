<script setup lang="ts">
// The annual accounts as the tax adviser binds them: two columns of figures, this year and the last,
// a single rule over a sum and a double one under it.
import { computed } from 'vue'
import { company } from '../model/people'
import { printMoney } from '../papers/print'
import type { AccountsSheet } from '../papers/types'
import Signature from './Signature.vue'

const props = defineProps<{ sheet: AccountsSheet }>()
const groups = computed(() => props.sheet.groups.map((group) => ({ ...group, now: group.rows.reduce((sum, { value }) => sum + value, 0), then: group.rows.reduce((sum, { before }) => sum + before, 0) })))
</script>

<template>
  <div class="body accounts">
    <p class="ink">{{ company.name }}, {{ company.address[1]!.slice(6) }}</p>
    <h2 :data-mark="`title-${sheet.page}`">{{ sheet.title }}</h2>
    <table>
      <template v-for="group of groups" :key="group.name">
        <tbody>
          <tr class="head"><th>{{ group.name }}</th><th class="num">{{ sheet.year }}<br>EUR</th><th class="num">{{ sheet.year - 1 }}<br>EUR</th></tr>
          <tr v-for="row of group.rows" :key="row.id" :data-mark="row.id"><td>{{ row.label }}</td><td class="num">{{ printMoney(row.value) }}</td><td class="num">{{ printMoney(row.before) }}</td></tr>
          <tr class="sum"><td>{{ group.sum }}</td><td class="num"><span>{{ printMoney(group.now) }}</span></td><td class="num"><span>{{ printMoney(group.then) }}</span></td></tr>
        </tbody>
      </template>
    </table>
    <p :data-mark="sheet.note.id">{{ sheet.note.text }}</p>
    <div v-if="sheet.signed" class="sign"><p>{{ sheet.signed.place }}</p><Signature :name="sheet.signed.name" /><p data-mark="from">{{ sheet.signed.name }}, {{ sheet.signed.role }}</p></div>
  </div>
  <footer class="page">{{ sheet.page }}</footer>
</template>

<style scoped>
.accounts { padding: calc(28 * var(--mm)) calc(28 * var(--mm)) 0; font-size: calc(10 * var(--pt)); }
h2 { font-size: calc(19 * var(--pt)); font-weight: 600; margin-block: calc(2 * var(--mm)) calc(12 * var(--mm)); }
.head th { padding-block-start: calc(5 * var(--mm)); border-block-end: calc(.7 * var(--pt)) solid currentColor; vertical-align: bottom; }
.head .num { font-size: calc(8 * var(--pt)); font-weight: 500; }
td { padding-block: calc(1.7 * var(--mm)); }
.sum td { font-weight: 700; padding-block-end: calc(8 * var(--mm)); }
.sum span { border-block-start: calc(.7 * var(--pt)) solid currentColor; border-block-end: calc(2.2 * var(--pt)) double currentColor; padding-block: calc(.8 * var(--mm)); display: inline-block; min-inline-size: calc(30 * var(--mm)); }
.sign { margin-block-start: calc(12 * var(--mm)); }
.page { margin-block-start: auto; text-align: center; padding-block: calc(9 * var(--mm)); font-size: calc(8 * var(--pt)); }
</style>
