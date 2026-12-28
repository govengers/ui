<script setup lang="ts">
// The inspector's certificate: a form with a double frame, the tests as a table, a round stamp half
// over the signature. The scanner did not catch the year of the next inspection well.
import { computed } from 'vue'
import { printDay, printShortDay } from '../papers/print'
import type { CertificateSheet } from '../papers/types'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

const props = defineProps<{ sheet: CertificateSheet }>()
const next = computed(() => {
  const { faint, next } = props.sheet
  return faint ? { clear: next.text.slice(0, -faint.length), faint } : { clear: next.text, faint: '' }
})
</script>

<template>
  <Letterhead from="eckwardt" />
  <div class="form">
    <h2 data-block="title">{{ sheet.title }} <span>{{ sheet.number }}</span></h2>
    <dl class="cells"><div v-for="fact of sheet.facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div></dl>
    <table>
      <thead><tr><th>Test</th><th>Required</th><th>Found</th></tr></thead>
      <tbody><tr v-for="test of sheet.tests" :key="test.id" :data-block="test.id"><td>{{ test.what }}</td><td>{{ test.required }}</td><td>{{ test.found }}</td></tr></tbody>
    </table>
    <div class="findings"><h3>Findings</h3><p v-for="text of sheet.findings" :key="text.id" :data-block="text.id">{{ text.text }}</p></div>
    <p class="result" :data-block="sheet.result.id">{{ sheet.result.text }}</p>
    <p class="next" :data-block="sheet.next.id">{{ sheet.next.label }} <strong>{{ next.clear }}<span v-if="next.faint" class="faint">{{ next.faint }}</span></strong></p>
    <div class="sign">
      <div><p data-block="inspected">Inspected on {{ printDay(sheet.inspected) }}</p><Signature name="Reent Eckwardt" /><p class="line">Dipl.-Ing. Reent Eckwardt</p></div>
      <svg class="stamp" viewBox="0 0 120 120" fill="none" stroke="currentColor" aria-hidden="true">
        <defs><path :id="`ring-${sheet.number}`" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0" /></defs>
        <circle cx="60" cy="60" r="56" stroke-width="2.5" /><circle cx="60" cy="60" r="36" stroke-width="1.2" />
        <text fill="currentColor" stroke="none" font-size="11.5" font-weight="600"><textPath :href="`#ring-${sheet.number}`" textLength="258">PRÜFBÜRO ECKWARDT * AUTHORISED INSPECTOR *</textPath></text>
        <text x="60" y="57" text-anchor="middle" fill="currentColor" stroke="none" font-size="12" font-weight="700">ZP 0418</text><text x="60" y="72" text-anchor="middle" fill="currentColor" stroke="none" font-size="10">{{ printShortDay(sheet.inspected) }}</text>
      </svg>
    </div>
  </div>
  <FootLine from="eckwardt" />
</template>

<style scoped>
.form { margin-inline: calc(25 * var(--mm)) calc(20 * var(--mm)); border: calc(3 * var(--pt)) double var(--sheet-ink); }
.form > * { padding: calc(2.5 * var(--mm)) calc(4 * var(--mm)); border-block-end: calc(.5 * var(--pt)) solid var(--sheet-ink); }
.form > :last-child { border-block-end: none; }
h2 { font-size: calc(14 * var(--pt)); display: flex; justify-content: space-between; }
h2 span { font-weight: 500; }
.cells { display: grid; grid-template-columns: 1fr 1fr; gap: calc(2 * var(--mm)) calc(6 * var(--mm)); margin: 0; }
dt, th, h3 { font-size: calc(7.4 * var(--pt)); color: var(--sheet-ink); font-weight: 600; }
dd { margin: 0; }
table { padding: 0; }
td:first-child, th:first-child { padding-inline-start: calc(4 * var(--mm)); inline-size: 52%; }
td + td, th + th { border-inline-start: calc(.5 * var(--pt)) solid var(--sheet-ink); padding-inline: calc(3 * var(--mm)); }
tr + tr td { border-block-start: calc(.4 * var(--pt)) solid var(--ui-paper-line); }
.findings { min-block-size: calc(22 * var(--mm)); }
.result { font-weight: 600; font-size: calc(11.5 * var(--pt)); }
.next strong { font-size: calc(11.5 * var(--pt)); margin-inline-start: calc(3 * var(--mm)); }
.faint { opacity: .3; letter-spacing: .02em; filter: blur(calc(.25 * var(--pt))); }
.sign { display: flex; align-items: flex-end; min-block-size: calc(40 * var(--mm)); }
.line { border-block-start: calc(.5 * var(--pt)) solid currentColor; padding-block-start: calc(.8 * var(--mm)); inline-size: calc(62 * var(--mm)); font-size: calc(8 * var(--pt)); margin-block-start: calc(-2 * var(--mm)); }
.stamp { inline-size: calc(33 * var(--mm)); block-size: calc(33 * var(--mm)); color: #2a3f9a; opacity: .78; rotate: -9deg; margin-inline-start: calc(-14 * var(--mm)); }
</style>
