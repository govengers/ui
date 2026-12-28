<script setup lang="ts">
// A safety data sheet on one page: the substance, its signal word, the statements with their codes.
import type { SubstanceSheet } from '../papers/types'
import FootLine from './FootLine.vue'
import Letterhead from './Letterhead.vue'

defineProps<{ sheet: SubstanceSheet }>()
</script>

<template>
  <Letterhead from="velbrink" />
  <div class="body">
    <p class="kind">Safety data sheet, short form</p>
    <h2 :data-block="sheet.product.id">{{ sheet.product.text }}</h2>
    <p>CAS number {{ sheet.cas }}</p>
    <div class="hazards" :data-signal="sheet.signal">
      <p class="signal">{{ sheet.signal === 'none' ? 'No signal word' : sheet.signal }}</p>
      <p v-if="sheet.hazards.length === 0">Not classified as dangerous.</p>
      <dl v-else><div v-for="hazard of sheet.hazards" :key="hazard.id" :data-block="hazard.id"><dt>{{ hazard.label }}</dt><dd>{{ hazard.text }}</dd></div></dl>
    </div>
    <section v-for="section of sheet.sections" :key="section.id"><h3 :data-block="`${section.id}.0`">{{ section.heading }}</h3><p :data-block="section.id">{{ section.text }}</p></section>
  </div>
  <FootLine from="velbrink" />
</template>

<style scoped>
.kind { color: var(--sheet-ink); margin-block-start: calc(6 * var(--mm)); }
h2 { font-size: calc(22 * var(--pt)); }
.hazards { border: calc(1.6 * var(--pt)) solid currentColor; padding: calc(4 * var(--mm)) calc(5 * var(--mm)); margin-block: calc(7 * var(--mm)) calc(9 * var(--mm)); }
.hazards[data-signal="Danger"] { border-color: #c0262d; }
.hazards[data-signal="Warning"] { border-color: #d98a00; }
.signal { font-size: calc(15 * var(--pt)); font-weight: 700; }
dl { margin: calc(2 * var(--mm)) 0 0; display: grid; gap: calc(.8 * var(--mm)); }
dl > div { display: grid; grid-template-columns: calc(16 * var(--mm)) minmax(0, 1fr); }
dt { font-weight: 700; }
dd { margin: 0; }
section { display: grid; grid-template-columns: calc(38 * var(--mm)) minmax(0, 1fr); gap: calc(5 * var(--mm)); padding-block: calc(3.5 * var(--mm)); border-block-start: calc(.5 * var(--pt)) solid var(--ui-paper-line); }
h3 { font-size: calc(9.6 * var(--pt)); }
</style>
