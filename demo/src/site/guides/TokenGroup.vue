<script setup lang="ts">
// The tokens of one purpose, each drawn, with what it is for and its value on this screen.
import { look } from '../appearance'
import MotionBoard from './MotionBoard.vue'
import { tokensOf } from './presets'
import TokenDrawing from './TokenDrawing.vue'
import TokenName from './TokenName.vue'
import { hex, kindOf, type Worth } from './values'
import type { TokenGroup } from './virtual'

const props = defineProps<{
  group: TokenGroup
  /** What the browser says each token is worth here and now, and how it is drawn. */
  values: Record<string, Worth>
  /** With its introduction, when it is not what a search left of it. */
  whole?: boolean
}>()

/** "1.5rem" is 24 px to a person; a colour is its hex; a stack of faces is its first. */
function said(name: string): string {
  const { text: raw, kind } = props.values[name] ?? { text: '', kind: 'plain' }
  // Taken from the words it stands among: it has no value of its own.
  const share = /currentcolor\s*(\d+)?/i.exec(raw)
  if (share) return share[1] ? `${share[1]} % of the text colour` : 'the text colour'
  if (kind === 'ground' || kind === 'ink' || kind === 'line') return hex(raw)
  if (raw === '') return 'empty'
  if (kind === 'face') return raw.split(',')[0]!.replaceAll('"', '')
  if (kind === 'curve') return raw.startsWith('linear') ? 'a damped spring' : raw.replace('cubic-bezier', '')
  if (/^-?[\d.]+rem$/.test(raw)) return `${Math.round(parseFloat(raw) * 160) / 10} px`
  if (/^0(px)?$/.test(raw)) return '0'
  const reckoned = /^calc\(([\d.]+) \* ([\d.]+)(ms|rem)\)$/.exec(raw)
  if (reckoned) { const all = Number(reckoned[1]) * Number(reckoned[2]); return reckoned[3] === 'ms' ? `${all} ms` : `${Math.round(all * 160) / 10} px` }
  if (raw.startsWith('.')) return `0${raw}`
  return raw.replace(/(\d)(px|ms)$/, '$1 $2')
}
const from = (name: string): string | undefined => props.values[name]?.from
/** A scale stands beside itself; anything else is a line of a list. */
const scale = (names: string[]): boolean => names.length > 4 && names.every((name) => kindOf(name) !== 'plain')
</script>

<template>
  <div class="group">
    <p v-if="group.intro && whole" class="intro" v-html="group.intro" />
    <MotionBoard v-if="group.title === 'Movements' && whole" :key="look" class="moves" :tokens="tokensOf(look)" />
    <div v-for="row in group.rows" :key="row.names[0]" class="row" :data-scale="scale(row.names) || undefined">
      <ul>
        <li v-for="name in row.names" :key="name">
          <TokenDrawing :name="name" :value="values[name]?.text ?? ''" :kind="values[name]?.kind ?? kindOf(name)" />
          <TokenName :name="name" />
          <span class="value" :data-long="said(name).length > 24 || undefined">{{ said(name) }}<small v-if="from(name)">{{ from(name) }}</small></span>
        </li>
      </ul>
      <p class="use" v-html="row.use" />
    </div>
  </div>
</template>

<style scoped>
.intro { max-width: var(--ui-measure); margin-block-start: var(--ui-space-1); color: var(--ui-muted); }
.moves { margin-block: var(--ui-space-5) var(--ui-space-6); }
.row { display: grid; grid-template-columns: minmax(0, 28rem) minmax(0, 1fr); gap: var(--ui-space-6); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.intro + .row, .moves + .row, .row:first-child { margin-block-start: var(--ui-space-4); }
.use { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); max-width: var(--ui-measure); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: 7rem minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-width: 0; min-height: 2.25rem; }
.value { display: grid; justify-items: end; color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.value small { font-family: var(--ui-font-mono); font-size: var(--ui-text-xs); }
/* A shadow, a mix, a pattern: under the name, as long as it is. */
.value[data-long] { grid-column: 2 / -1; justify-items: start; white-space: normal; overflow-wrap: anywhere; }
.row[data-scale] .value { justify-items: start; grid-column: auto; padding-block-end: var(--ui-space-3); }
.row[data-scale] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); }
.row[data-scale] ul { grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0 var(--ui-space-4); }
/* Drawing, name and value each in a line with those beside them, however many lines one of them takes. */
.row[data-scale] li { grid-template-columns: minmax(0, 1fr); grid-template-rows: subgrid; grid-row: span 3; align-items: start; gap: 0; }
.row[data-scale] li > :first-child { align-self: end; }
@media (max-width: 64rem) { .row { grid-template-columns: minmax(0, 1fr); gap: 0; } }
@media (max-width: 48rem) {
  li { grid-template-columns: 5rem minmax(0, 1fr) auto; }
  .row[data-scale] ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
