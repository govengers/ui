<script setup lang="ts">
// The tokens of one purpose, each drawn, with what it is for and its value on this screen.
import { look } from '../appearance'
import MotionBoard from './MotionBoard.vue'
import { tokensOf } from './presets'
import TokenDrawing from './TokenDrawing.vue'
import TokenName from './TokenName.vue'
import { hex, kindOf } from './values'
import type { TokenGroup } from './virtual'

const props = defineProps<{
  group: TokenGroup
  /** What the browser says each token is worth here and now. */
  values: Record<string, string>
  /** With its introduction, when it is not what a search left of it. */
  whole?: boolean
}>()

/** "1.5rem" is 24 px to a person; a colour is its hex; a stack of faces is its first. */
function said(name: string): string {
  const raw = props.values[name] ?? ''
  const kind = kindOf(name)
  if (kind === 'ground' || kind === 'ink' || kind === 'line') return hex(raw)
  if (kind === 'face') return raw.split(',')[0]!.replaceAll('"', '')
  if (kind === 'curve') return raw.startsWith('linear') ? 'a damped spring' : raw.replace('cubic-bezier', '')
  if (/^-?[\d.]+rem$/.test(raw)) return `${Math.round(parseFloat(raw) * 160) / 10} px`
  if (/^0(px)?$/.test(raw)) return '0'
  if (kind === 'shadow') return raw === 'none' ? 'none' : ''
  const reckoned = /^calc\(([\d.]+) \* ([\d.]+)(ms|rem)\)$/.exec(raw)
  if (reckoned) { const all = Number(reckoned[1]) * Number(reckoned[2]); return reckoned[3] === 'ms' ? `${all} ms` : `${Math.round(all * 160) / 10} px` }
  if (raw.length > 24) return ''
  if (raw.startsWith('.')) return `0${raw}`
  return raw.replace(/(\d)(px|ms)$/, '$1 $2')
}
/** A scale stands beside itself; anything else is a line of a list. */
const scale = (names: string[]): boolean => names.length > 4 && names.every((name) => kindOf(name) !== 'plain')
</script>

<template>
  <div class="group">
    <p v-if="group.intro && whole" class="intro" v-html="group.intro" />
    <MotionBoard v-if="group.title === 'Movements' && whole" :key="look" class="board" :tokens="tokensOf(look)" />
    <div v-for="row in group.rows" :key="row.names[0]" class="row" :data-scale="scale(row.names) || undefined">
      <ul>
        <li v-for="name in row.names" :key="name">
          <TokenDrawing :name="name" :value="values[name] ?? ''" />
          <TokenName :name="name" />
          <span class="value">{{ said(name) }}</span>
        </li>
      </ul>
      <p class="use" v-html="row.use" />
    </div>
  </div>
</template>

<style scoped>
.intro { max-width: var(--ui-measure); margin-block-start: var(--ui-space-1); color: var(--ui-muted); }
.board { margin-block: var(--ui-space-5) var(--ui-space-6); }
.row { display: grid; grid-template-columns: minmax(0, 28rem) minmax(0, 1fr); gap: var(--ui-space-6); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.intro + .row, .board + .row, .row:first-child { margin-block-start: var(--ui-space-4); }
.use { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); max-width: var(--ui-measure); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: 7rem minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-width: 0; min-height: 2.25rem; }
.value { color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.row[data-scale] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); }
.row[data-scale] ul { grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: var(--ui-space-3) var(--ui-space-4); }
.row[data-scale] li { grid-template-columns: minmax(0, 1fr); align-content: end; gap: 0; }
@media (max-width: 64rem) { .row { grid-template-columns: minmax(0, 1fr); gap: 0; } }
@media (max-width: 48rem) {
  li { grid-template-columns: 5rem minmax(0, 1fr) auto; }
  .row[data-scale] ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
