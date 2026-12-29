<script setup lang="ts">
// Props, events, slots and keys as the card of the piece says them, with the words the card has around
// each table: the shape of a type, an example, what the component exposes.
import { computed, h } from 'vue'
import { partsOf } from './code'
import type { Piece } from './types'
import './code.css'

const props = defineProps<{ piece: Omit<Piece, 'examples'> }>()

/** A folder with two components has a table for each. */
const components = computed(() => {
  const names = [...new Set(props.piece.props.map(({ of }) => of))]
  return names.map(of => ({ of, rows: props.piece.props.filter(prop => prop.of === of) }))
})
/** What a cell says, its code set apart from its words. */
const CellWords = ({ text }: { text: string }) => partsOf(text).map((part, _, all) => (part.code ? h('code', all.length === 1 ? { class: 'alone' } : {}, part.text) : part.text))
CellWords.props = ['text']
/** Most slots hand nothing over: then the column stays away. */
const gives = computed(() => props.piece.slots.some(({ scope }) => handed(scope)))
const handed = (scope: string): boolean => scope !== '' && scope !== 'none'
/** `'sm' | 'md'` reads better in parts that may wrap. */
const parts = (type: string): string[] => (/[({<`]/.test(type) ? [type] : type.split('|').map(part => part.trim()))
</script>

<template>
  <section v-if="piece.props.length > 0" aria-labelledby="props">
    <h2 id="props">Props</h2>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.props?.before" class="site-prose site-words before" v-html="piece.notes.props.before" />
    <template v-for="{ of, rows } in components" :key="of ?? ''">
      <h3 v-if="of && of !== piece.name">{{ of }}</h3>
      <div class="scroll" tabindex="0" role="region" :aria-label="`Props of ${of ?? piece.name}`">
        <table class="site-words">
          <thead><tr><th scope="col">Prop</th><th scope="col">Type</th><th scope="col">Default</th><th scope="col">What it does</th></tr></thead>
          <tbody>
            <tr v-for="prop in rows" :id="`prop-${of && of !== piece.name ? `${of}-` : ''}${prop.name}`" :key="prop.name">
              <th scope="row"><code>{{ prop.name }}</code></th>
              <td class="type"><template v-for="(part, index) in parts(prop.type)" :key="part"><span v-if="index > 0" class="or" aria-hidden="true">|</span><CellWords :text="part" /></template></td>
              <td class="usual" :data-none="prop.default === '-' || undefined"><span v-if="prop.required" class="needed">required</span><span v-else-if="prop.default"><CellWords :text="prop.default" /></span></td>
              <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
              <td class="words" v-html="prop.meaning" />
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.props?.after" class="site-prose site-words after" v-html="piece.notes.props.after" />
  </section>
  <section v-if="piece.events.length > 0 || piece.noEvents" aria-labelledby="events">
    <h2 id="events">Events</h2>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.events?.before" class="site-prose site-words before" v-html="piece.notes.events.before" />
    <div v-if="piece.noEvents" class="site-prose site-words" v-html="piece.noEvents" />
    <div v-else class="scroll" tabindex="0" role="region" :aria-label="`Events of ${piece.name}`">
      <table class="site-words">
        <thead><tr><th scope="col">Event</th><th scope="col">Carries</th><th scope="col">When</th></tr></thead>
        <tbody>
          <tr v-for="event in piece.events" :key="`${event.of}:${event.name}`">
            <th scope="row"><code>{{ event.name }}</code><small v-if="event.of" class="of">{{ event.of }}</small></th>
            <td class="type"><CellWords v-if="event.payload && event.payload !== 'none'" :text="event.payload" /></td>
            <td class="words" v-html="event.when" />
          </tr>
        </tbody>
      </table>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.events?.after" class="site-prose site-words after" v-html="piece.notes.events.after" />
  </section>
  <section v-if="piece.slots.length > 0" aria-labelledby="slots">
    <h2 id="slots">Slots</h2>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.slots?.before" class="site-prose site-words before" v-html="piece.notes.slots.before" />
    <div class="scroll" tabindex="0" role="region" :aria-label="`Slots of ${piece.name}`">
      <table class="site-words">
        <thead><tr><th scope="col">Slot</th><th v-if="gives" scope="col">Gives</th><th scope="col">What goes in</th></tr></thead>
        <tbody>
          <tr v-for="slot in piece.slots" :key="`${slot.of}:${slot.name}`">
            <th scope="row"><code>{{ slot.name }}</code><small v-if="slot.of" class="of">{{ slot.of }}</small></th>
            <td v-if="gives" class="type"><CellWords v-if="handed(slot.scope)" :text="slot.scope" /></td>
            <td class="words" v-html="slot.content" />
          </tr>
        </tbody>
      </table>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.slots?.after" class="site-prose site-words after" v-html="piece.notes.slots.after" />
  </section>
  <section v-if="piece.keys.length > 0" aria-labelledby="keys">
    <h2 id="keys">Keys</h2>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.keys?.before" class="site-prose site-words before" v-html="piece.notes.keys.before" />
    <table class="site-words narrow">
      <tbody>
        <tr v-for="key in piece.keys" :key="key.keys">
          <th scope="row" v-html="key.keys" />
          <td class="words" v-html="key.does" />
        </tr>
      </tbody>
    </table>
    <!-- eslint-disable-next-line vue/no-v-html: the card's own words, made into HTML by the build -->
    <div v-if="piece.notes.keys?.after" class="site-prose site-words after" v-html="piece.notes.keys.after" />
  </section>
</template>

<style scoped>
section { min-width: 0; }
h2 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-xl); scroll-margin-block-start: var(--ui-space-4); }
h3 { margin-block: var(--ui-space-5) var(--ui-space-2); font-size: var(--ui-text-md); }
.before { margin-block-end: var(--ui-space-4); }
.after { margin-block-start: var(--ui-space-5); }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
:is(th, td) { padding: var(--ui-space-3) var(--ui-space-4) var(--ui-space-3) 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: start; vertical-align: top; }
thead th { padding-block: 0 var(--ui-space-2); border-color: var(--ui-border-strong); color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
tbody th { font-weight: var(--ui-weight-semibold); white-space: nowrap; }
tbody th code { font-weight: inherit; }
.of { display: block; color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.type { min-width: 7rem; max-width: 15rem; }
.type, .type :deep(code) { color: var(--ui-ink-2); }
/* Of several that may be, each stays in one piece; in a sentence it goes on in the line. */
.type :deep(.alone) { display: inline-block; max-width: 100%; }
.or { margin-inline: 0.4em; color: var(--ui-border-strong); }
.needed { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.words { min-width: 16rem; color: var(--ui-ink-2); text-wrap: pretty; }
tr:target { background: var(--ui-selected); }
@media (max-width: 48rem) {
  /* On a phone a row is a block: name, type and what is true without it in one line, the words under them. */
  thead { display: none; }
  table, tbody { display: block; }
  tr { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-1) var(--ui-space-3); padding-block: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  :is(th, td) { min-width: 0; max-width: 100%; padding: 0; border: 0; }
  /* Six keys that do the same take two lines. */
  tbody th { white-space: normal; overflow-wrap: anywhere; }
  .type:not(:has(code)), .usual:not(:has(*)), .usual[data-none] { display: none; }
  .usual:has(code)::before { content: "Default "; color: var(--ui-muted); }
  .type { min-width: 0; max-width: 100%; }
  .words { flex: 1 0 100%; }
}
</style>
