<script setup lang="ts">
// A work instruction, the kind that hangs beside the door: a frame in the warning colour, sections
// with a sign of their own, and the numbers to call where the eye ends.
import type { InstructionSheet } from '../papers/types'
import { company } from '../model/people'

defineProps<{ sheet: InstructionSheet }>()
</script>

<template>
  <div class="poster">
    <header>
      <div class="meta"><span data-mark="from">{{ company.name }}</span><span>{{ sheet.number }}</span></div>
      <h2 :data-mark="sheet.title.id">{{ sheet.title.text }}</h2>
      <p>{{ sheet.area }}</p>
    </header>
    <section v-for="section of sheet.sections" :key="section.id" :data-sort="section.sort">
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
        <template v-if="section.sort === 'danger'"><path d="M20 5 37 35H3Z" fill="#f5c518" /><path d="M20 15v10M20 30v.1" stroke-width="4" /></template>
        <template v-else-if="section.sort === 'protect'"><circle cx="20" cy="20" r="17" fill="#1f5fa8" stroke="none" /><path d="M12 24c0-10 16-10 16 0M10 24h20M14 29h12" stroke="#ffffff" /></template>
        <template v-else-if="section.sort === 'act'"><circle cx="20" cy="20" r="17" fill="#c0262d" stroke="none" /><path d="M20 11v11M20 29v.1" stroke="#ffffff" stroke-width="5" /></template>
        <template v-else-if="section.sort === 'aid'"><rect x="3" y="3" width="34" height="34" rx="2" fill="#1d7a45" stroke="none" /><path d="M20 10v20M10 20h20" stroke="#ffffff" stroke-width="7" stroke-linecap="butt" /></template>
        <template v-else><circle cx="20" cy="20" r="16" /><path d="M20 18v11M20 11v.1" stroke-width="4" /></template>
      </svg>
      <div>
        <h3 :data-mark="section.id">{{ section.heading }}</h3>
        <ol v-if="section.sort === 'act'"><li v-for="item of section.items" :key="item.id" :data-mark="item.id">{{ item.text }}</li></ol>
        <template v-else><p v-for="item of section.items" :key="item.id" :data-mark="item.id">{{ item.text }}</p></template>
      </div>
    </section>
    <dl><div v-for="phone of sheet.phones" :key="phone.id" :data-mark="phone.id"><dt>{{ phone.label }}</dt><dd>{{ phone.text }}</dd></div></dl>
    <footer>{{ sheet.version }}</footer>
  </div>
</template>

<style scoped>
.poster { flex: 1; margin: calc(9 * var(--mm)); border: calc(5 * var(--mm)) solid #e07b00; display: flex; flex-direction: column; font-size: calc(10 * var(--pt)); }
header { padding: calc(5 * var(--mm)) calc(8 * var(--mm)) calc(4 * var(--mm)); border-block-end: calc(1.2 * var(--pt)) solid currentColor; }
.meta { display: flex; justify-content: space-between; font-size: calc(8.4 * var(--pt)); }
h2 { margin-block: calc(1.5 * var(--mm)); font-size: calc(25 * var(--pt)); line-height: 1.15; }
section { display: grid; grid-template-columns: calc(14 * var(--mm)) minmax(0, 1fr); gap: calc(5 * var(--mm)); padding: calc(3.2 * var(--mm)) calc(8 * var(--mm)); border-block-end: calc(.5 * var(--pt)) solid var(--ui-paper-line); }
section svg { inline-size: calc(12 * var(--mm)); block-size: calc(12 * var(--mm)); }
h3 { font-size: calc(11 * var(--pt)); }
section p + p, li + li { margin-block-start: calc(.9 * var(--mm)); }
ol { margin: 0; padding-inline-start: calc(5 * var(--mm)); }
li::marker { font-weight: 700; }
dl { margin: auto 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-flow: column; background: #1c1c1f; color: #ffffff; }
dl > div { padding: calc(3 * var(--mm)) calc(8 * var(--mm)); }
dl > div[data-marked] { color: var(--ui-on-paper); }
dt { font-size: calc(8 * var(--pt)); }
dd { margin: 0; font-size: calc(13 * var(--pt)); font-weight: 700; white-space: nowrap; }
footer { padding: calc(2.5 * var(--mm)) calc(8 * var(--mm)); font-size: calc(8 * var(--pt)); }
</style>
