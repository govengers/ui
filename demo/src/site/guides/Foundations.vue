<script setup lang="ts">
// /foundations: the tokens of the look on screen. First the running application, which says what each
// of its parts wears, then every token by its purpose, drawn, with its value here and now.
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { tokenGroups } from 'virtual:token-groups'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../ui/Button/Button.vue'
import Input from '../../../../ui/Input/Input.vue'
import { density, look, titleOf } from '../appearance'
import { darkNow } from './dark'
import MotionBoard from './MotionBoard.vue'
import { tokensOf } from './presets'
import TokenDrawing from './TokenDrawing.vue'
import TokenName from './TokenName.vue'
import { hex, kindOf } from './values'
import XRay from './XRay.vue'

const search = ref('')
/** Without its tags, for the search. */
const words = (html: string): string => html.replace(/<[^>]+>/g, '')
const groups = computed(() => {
  const asked = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const fits = (text: string): boolean => asked.every((word) => text.toLowerCase().includes(word))
  return tokenGroups.map((group) => ({ ...group, id: group.title.toLowerCase().replace(/\W+/g, '-'), rows: group.rows.filter((row) => fits(`${group.title} ${row.names.join(' ')} ${words(row.use)}`)) })).filter(({ rows }) => rows.length > 0)
})
const total = tokenGroups.reduce((sum, { rows }) => sum + rows.reduce((all, { names }) => all + names.length, 0), 0)

// What each token is worth on this screen: asked of the browser, so look, theme, density and pointer count.
const values = shallowRef<Record<string, string>>({})
const probe = ref<HTMLElement>()
function read(): void {
  if (!probe.value) return
  const root = getComputedStyle(document.documentElement)
  const own = getComputedStyle(probe.value)
  values.value = Object.fromEntries(tokenGroups.flatMap(({ rows }) => rows.flatMap(({ names }) => names)).map((name) => {
    const raw = root.getPropertyValue(name).trim()
    if (!['ground', 'ink', 'line'].includes(kindOf(name))) return [name, raw]
    probe.value!.style.color = ''
    probe.value!.style.color = `var(${name})`
    return [name, own.color]
  }))
}
onMounted(read)
watch([look, density, darkNow], () => void nextTick(read))

/** "1.5rem" is 24 px to a person; a colour is its hex; a stack of faces is its first. */
function said(name: string): string {
  const raw = values.value[name] ?? ''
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
  <article class="foundations">
    <header>
      <h1>Foundations</h1>
      <p>Every piece takes its colours, sizes and times from tokens, and a look is nothing but their values. Point at the application to see what it wears.</p>
    </header>
    <XRay />

    <div class="body">
      <div class="aside">
        <Input v-model="search" type="search" name="token" aria-label="Find a token" :placeholder="`Find one of ${total} tokens`" />
        <nav aria-label="Groups of tokens"><a v-for="group in groups" :key="group.id" :href="`#${group.id}`">{{ group.title }}</a></nav>
      </div>
      <div class="groups">
        <EmptyState v-if="groups.length === 0" icon="search" :title="`No token fits “${search}”`" description="Try what it is for: hover, title, table, corner.">
          <template #action><Button @click="search = ''">Show all of them</Button></template>
        </EmptyState>
        <section v-for="group in groups" :id="group.id" :key="group.id">
          <h2>{{ group.title }}</h2>
          <p v-if="group.intro && !search" class="intro" v-html="group.intro" />
          <MotionBoard v-if="group.title === 'Movements' && !search" :key="look" class="board" :tokens="tokensOf(look)" />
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
        </section>
      </div>
    </div>
    <span ref="probe" class="ui-visually-hidden" aria-hidden="true" />
  </article>
</template>

<style scoped>
.foundations { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
.body { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: var(--ui-space-8); margin-block-start: var(--ui-space-8); }
.aside { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); align-self: start; display: grid; gap: var(--ui-space-3); }
nav { display: grid; }
nav a { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-decoration: none; }
@media (hover: hover) { nav a:hover { color: var(--ui-accent); text-decoration: underline; } }
.groups { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); min-width: 0; }
section { scroll-margin-block-start: calc(var(--ui-sticky-top) + var(--ui-space-4)); }
h2 { font-size: var(--ui-text-xl); }
.intro { max-width: var(--ui-measure); margin-block-start: var(--ui-space-1); color: var(--ui-muted); }
.board { margin-block: var(--ui-space-5) var(--ui-space-6); }
.row { display: grid; grid-template-columns: minmax(0, 28rem) minmax(0, 1fr); gap: var(--ui-space-6); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
h2 + .row, .intro + .row, .board + .row { margin-block-start: var(--ui-space-4); }
.use { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); max-width: var(--ui-measure); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: 7rem minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-width: 0; min-height: 2.25rem; }
.value { color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.row[data-scale] { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-2); }
.row[data-scale] ul { grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: var(--ui-space-3) var(--ui-space-4); }
.row[data-scale] li { grid-template-columns: minmax(0, 1fr); align-content: end; gap: 0; }
@media (max-width: 64rem) { .row { grid-template-columns: minmax(0, 1fr); gap: 0; } }
@media (max-width: 48rem) {
  .body { grid-template-columns: minmax(0, 1fr); }
  .aside { position: static; }
  nav { display: none; }
  li { grid-template-columns: 5rem minmax(0, 1fr) auto; }
  .row[data-scale] ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
