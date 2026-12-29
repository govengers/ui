<script setup lang="ts">
// One page of a contract: title and parties on the first, clauses, the signatures on the last. The
// landlord sets it like a book, the others in their own face with the clause numbers in the margin.
import { computed } from 'vue'
import type { ContractSheet } from '../papers/types'
import { liveryOf } from './livery'
import Letterhead from './Letterhead.vue'
import Signature from './Signature.vue'

const props = defineProps<{ sheet: ContractSheet }>()
const book = computed(() => liveryOf(props.sheet.from).head === 'center')
</script>

<template>
  <Letterhead v-if="sheet.page === 1 && !book" :from="sheet.from" :unmarked="sheet.parties !== undefined" />
  <div class="body contract" :class="{ book, first: sheet.page === 1 }">
    <div v-if="sheet.page > 1" class="running"><span>{{ sheet.title.text }}, {{ sheet.subtitle }}</span><span>{{ sheet.version }}</span></div>
    <header v-if="sheet.page === 1">
      <p v-if="book" class="draft" data-mark="date">{{ sheet.version }}</p>
      <h2 :data-mark="sheet.title.id">{{ sheet.title.text }}</h2>
      <p class="subtitle">{{ sheet.subtitle }}</p>
      <div v-if="sheet.parties" class="parties">
        <template v-for="(party, index) of sheet.parties" :key="party.name">
          <p v-if="index > 0" class="and">and</p>
          <p :data-mark="party.id"><strong>{{ party.name }}</strong><br>{{ party.address }}<br><span class="role">in the following: {{ party.role }}</span></p>
        </template>
      </div>
    </header>
    <section v-for="clause of sheet.clauses" :key="clause.id" class="clause">
      <h3 :data-mark="clause.id"><span class="number">{{ clause.number }}</span> {{ clause.heading }}</h3>
      <p v-for="text of clause.text" :key="text.id" :data-mark="text.id">{{ text.text }}</p>
    </section>
    <div v-if="sheet.signatures" class="signatures">
      <div v-for="person of sheet.signatures" :key="person.name">
        <p>{{ person.place }}</p>
        <Signature v-if="person.signed" :name="person.name" /><div v-else class="unsigned" />
        <p class="line">{{ person.name }}<br>{{ person.role }}</p>
      </div>
    </div>
  </div>
  <footer class="page"><span v-if="sheet.page === 1 && !book" data-mark="date">{{ sheet.version }}</span><span>{{ sheet.page }} / {{ sheet.pages }}</span></footer>
</template>

<style scoped>
.contract { padding-block-start: calc(14 * var(--mm)); padding-inline: calc(25 * var(--mm)); }
.contract.first:not(.book) { padding-block-start: calc(4 * var(--mm)); }
.running { display: flex; justify-content: space-between; font-size: calc(7.6 * var(--pt)); border-block-end: calc(.5 * var(--pt)) solid currentColor; padding-block-end: calc(1.2 * var(--mm)); margin-block-end: calc(8 * var(--mm)); }
h2 { font-size: calc(21 * var(--pt)); color: var(--sheet-ink); line-height: 1.15; }
.subtitle { font-size: calc(12 * var(--pt)); }
.parties { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: calc(6 * var(--mm)); margin-block: calc(8 * var(--mm)); }
.role { font-size: .88em; color: color-mix(in srgb, var(--ui-on-paper) 72%, var(--ui-paper)); }
.clause { position: relative; padding-inline-start: calc(9 * var(--mm)); margin-block-end: calc(6.5 * var(--mm)); }
.clause h3 { font-size: 1.08em; margin-block-end: calc(1 * var(--mm)); inline-size: fit-content; }
.number { position: absolute; inset-inline-start: 0; color: var(--sheet-ink); }
.clause p + p { margin-block-start: calc(1.5 * var(--mm)); }
.signatures { display: grid; grid-template-columns: 1fr 1fr; gap: calc(14 * var(--mm)); margin-block-start: calc(16 * var(--mm)); }
.unsigned { block-size: calc(13.5 * var(--mm)); }
.line { border-block-start: calc(.5 * var(--pt)) solid currentColor; padding-block-start: calc(1 * var(--mm)); font-size: .88em; }
.page { margin-block-start: auto; display: flex; justify-content: flex-end; gap: calc(6 * var(--mm)); padding: calc(3 * var(--mm)) calc(25 * var(--mm)) calc(9 * var(--mm)); font-size: calc(7.6 * var(--pt)); }
.page span:first-child:not(:last-child) { margin-inline-end: auto; }

.book { padding-inline: calc(30 * var(--mm)); padding-block-start: calc(20 * var(--mm)); line-height: 1.5; hyphens: auto; text-align: justify; }
.book header { text-align: center; }
.book h2 { font-size: calc(26 * var(--pt)); font-weight: 500; text-align: center; margin-block-start: calc(6 * var(--mm)); }
.book .subtitle { font-size: calc(14 * var(--pt)); }
.book .draft { font-size: .86em; }
.book .parties { grid-template-columns: minmax(0, 1fr); gap: calc(1.5 * var(--mm)); margin-block: calc(7 * var(--mm)) calc(8 * var(--mm)); }
.book .and { font-style: normal; }
.book .clause { padding: 0; }
.book .clause h3 { inline-size: auto; text-align: center; font-weight: 600; }
.book .number { position: static; }
.book .signatures { text-align: start; }
</style>
