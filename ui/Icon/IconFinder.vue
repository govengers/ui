<script setup lang="ts">
// The set as one wall, for the demo and the site: a row per meaning, a search that knows what people
// call things ("bin" finds trash, "money" the row of that name), the arrow keys, and a press copies the name. Not copied into projects.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, type VNode } from 'vue'
import Button from '../Button/Button.vue'
import Input from '../Input/Input.vue'
import Icon from './Icon.vue'
import { aliases, type icons } from './icons'
import { iconGroups } from './names'

type Name = keyof typeof icons
/** Up to this many hits stand with their names; more would be a wall of words. */
const readable = 24

const formerNames = Object.entries(aliases)
const all = iconGroups.map((group) => ({
  title: group.title,
  items: Object.entries(group.icons).map(([name, [use, words]]) => ({
    name: name as Name, use,
    /** What the search looks through, split into words, the parts of the name and the title of its row among them. */
    words: `${group.title} ${name} ${name.replaceAll('-', ' ')} ${use} ${words} ${formerNames.filter(([, current]) => current === name).map(([former]) => former).join(' ')}`.toLowerCase().split(/[\s,()]+/),
  })),
}))
const total = all.reduce((sum, group) => sum + group.items.length, 0)

const query = ref('')
const groups = computed(() => {
  const terms = query.value.toLowerCase().split(/[\s,]+/).filter(Boolean)
  return all
    .map((group) => ({ ...group, items: group.items.filter((item) => terms.every((term) => item.words.some((word) => word.startsWith(term)))) }))
    .filter((group) => group.items.length > 0)
})
const hits = computed(() => groups.value.flatMap((group) => group.items))
/** What Enter copies: the icon of that name, else the one that means just that, else one whose name begins so, else the first. */
const best = computed(() => {
  const typed = query.value.trim().toLowerCase()
  if (typed === '') return undefined
  const name = typed.replaceAll(' ', '-')
  return (hits.value.find((item) => item.name === name) ?? hits.value.find((item) => item.use.toLowerCase().split(', ').includes(typed)) ?? hits.value.find((item) => item.name.startsWith(name)) ?? hits.value[0])?.name
})
/** By the button, else by themselves where few are left. */
const names = ref<boolean>()
const named = computed(() => names.value ?? (query.value.trim() !== '' && hits.value.length > 0 && hits.value.length <= readable))

/** The icon under the pointer or the focus: the line beside the search says what it is called and means. */
const pointed = ref<Name>()
/** The one Tab stop of the wall, moved by the arrow keys. */
const stop = ref<Name>()
const tabStop = computed(() => hits.value.find((item) => item.name === stop.value)?.name ?? hits.value[0]?.name)
const copied = ref<{ name: Name; worked: boolean }>()
const shown = computed(() => hits.value.find((item) => item.name === (copied.value?.name ?? pointed.value)))

let timer: ReturnType<typeof setTimeout> | undefined
/** The press whose write may still speak: an older one that ends later says nothing. */
let current = 0
onBeforeUnmount(() => { current += 1; clearTimeout(timer) })
async function copy(name: Name): Promise<void> {
  const mine = ++current
  clearTimeout(timer)
  copied.value = undefined
  let worked = true
  try { await navigator.clipboard.writeText(name) } catch { worked = false }
  if (mine !== current) return
  copied.value = { name, worked }
  // A name to copy by hand stays until the next press or search: the pointer crosses other icons on its way to it.
  if (worked) timer = setTimeout(() => { copied.value = undefined }, 1600)
}
watch(query, () => {
  current += 1
  clearTimeout(timer)
  copied.value = undefined
  if (names.value === false) names.value = undefined
})
/** The name to copy by hand has the focus and is selected; Escape leads back to its icon. */
function take({ el }: VNode): void {
  const field = (el as HTMLElement).querySelector('input')!
  field.focus()
  field.select()
}
function goBack(): void {
  const name = copied.value?.name
  copied.value = undefined
  focus(cells().find((cell) => cell.dataset['icon'] === name))
}
const done = (name: Name): boolean => copied.value?.worked === true && copied.value.name === name
function point(name: Name | undefined): void {
  if (name !== undefined && copied.value?.worked && name !== copied.value.name) copied.value = undefined
  pointed.value = name
}

const wall = useTemplateRef<HTMLElement>('wall')
const search = useTemplateRef<InstanceType<typeof Input>>('search')
const cells = (): HTMLButtonElement[] => [...wall.value?.querySelectorAll('button') ?? []]
function focus(cell: HTMLButtonElement | undefined): void {
  if (!cell) return
  stop.value = cell.dataset['icon'] as Name
  void nextTick(() => cell.focus())
}
/** The cell nearest to this one in the next line up or down. */
function beside(cell: HTMLButtonElement, down: boolean): HTMLButtonElement | undefined {
  const from = cell.getBoundingClientRect()
  const line = (box: DOMRect): number => (down ? box.top - from.top : from.top - box.top)
  const middle = (box: DOMRect): number => Math.abs(box.left + box.width / 2 - from.left - from.width / 2)
  return cells().map((other) => ({ other, box: other.getBoundingClientRect() }))
    .filter(({ box }) => line(box) > 4)
    .sort((a, b) => line(a.box) - line(b.box) || middle(a.box) - middle(b.box))[0]?.other
}
function onKey(event: KeyboardEvent): void {
  const list = cells()
  const cell = (event.target as HTMLElement).closest('button')!
  const at = list.indexOf(cell)
  const ahead = getComputedStyle(cell).direction === 'rtl' ? -1 : 1
  const next = { ArrowRight: () => list[at + ahead], ArrowLeft: () => list[at - ahead], Home: () => list[0], End: () => list.at(-1), ArrowDown: () => beside(cell, true), ArrowUp: () => beside(cell, false) }[event.key]
  if (!next) return
  event.preventDefault()
  const target = next()
  if (target) focus(target)
  else if (event.key === 'ArrowUp') search.value?.focus()
}
function onSearchKey(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    focus(cells().find((cell) => cell.dataset['icon'] === best.value) ?? cells()[0])
  }
  if (event.key === 'Enter' && named.value && best.value) void copy(best.value)
}
const found = computed(() => (query.value.trim() === '' ? '' : `${hits.value.length === 1 ? '1 icon' : `${hits.value.length} icons`}.${named.value && best.value ? ` Enter copies ${best.value}.` : ''}`))
function clear(): void {
  query.value = ''
  search.value?.focus()
}
</script>

<template>
  <div class="finder">
    <div class="finder__head">
      <Input ref="search" v-model="query" class="finder__search" type="search" name="icon" aria-label="Search icons" placeholder="Search, for example: bank" autocomplete="off" @keydown="onSearchKey">
        <template #prefix><Icon name="search" /></template>
      </Input>
      <p class="finder__line">
        <template v-if="shown">
          <span class="finder__sizes"><Icon v-for="size in ['sm', 'md', 'lg'] as const" :key="size" :name="shown.name" :size="size" /></span>
          <Input v-if="copied && !copied.worked" :model-value="copied.name" size="sm" name="byHand" readonly aria-label="Copy by hand" @vue:mounted="take" @keydown.esc="goBack" />
          <span class="finder__words"><span v-if="copied" class="finder__what">{{ copied.worked ? 'Copied' : 'Copy it by hand' }} <b v-if="copied.worked">{{ shown.name }}</b></span><b v-else>{{ shown.name }}</b> <span>{{ shown.use }}</span></span>
        </template>
        <template v-else-if="query.trim() !== ''">{{ hits.length === 0 ? '' : found }}</template>
        <template v-else>{{ total }} icons. Press one to copy its name.</template>
      </p>
      <Button :aria-pressed="named" @click="names = !named">Names</Button>
      <span class="ui-visually-hidden" role="status">{{ copied ? (copied.worked ? `Copied ${copied.name}` : `Could not copy ${copied.name}`) : found }}</span>
    </div>
    <div v-if="hits.length > 0" ref="wall" class="finder__wall" :data-named="named || undefined" @keydown="onKey" @pointerleave="point(undefined)" @focusout="point(undefined)">
      <div v-for="group in groups" :key="group.title" class="finder__group" role="group" :aria-label="group.title">
        <span class="finder__title" aria-hidden="true">{{ group.title }}</span>
        <div class="finder__icons">
          <button
            v-for="item in group.items" :key="item.name" type="button" class="finder__icon" :data-icon="item.name" :data-copied="done(item.name) || undefined"
            :data-long="item.name.length + (item.name === best ? 3 : 0) > 14 || undefined"
            :aria-label="named ? undefined : `${item.name}, ${item.use}`" :tabindex="item.name === tabStop ? 0 : -1"
            @click="copy(item.name)" @focus="stop = item.name; point(item.name)" @pointerenter="$event.pointerType === 'mouse' && point(item.name)"
          >
            <span class="ui-swap"><Transition name="ui-swap"><Icon :key="done(item.name) ? 'check' : item.name" :name="done(item.name) ? 'check' : item.name" /></Transition></span>
            <span v-if="named">{{ item.name }}</span>
            <Icon v-if="named && item.name === best" name="corner-down-left" size="sm" class="finder__enter" />
          </button>
        </div>
      </div>
    </div>
    <div v-else class="finder__none">
      <p>No icon answers to "{{ query.trim() }}". Try what it does, not what it looks like.</p>
      <Button @click="clear">Clear the search</Button>
    </div>
  </div>
</template>

<style scoped>
.finder { --_cell: 2.25rem; --_inset: calc((var(--_cell) - var(--ui-icon-md)) / 2); container-type: inline-size; background: var(--ui-surface); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
/* The search and the name stay in sight while the wall scrolls under them. */
.finder__head { position: sticky; top: var(--ui-sticky-top); z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-5); padding: var(--ui-space-4) var(--ui-space-5); background: var(--ui-surface); border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0; }
.finder__search { flex: 0 1 20rem; min-width: 0; }
.finder__line { flex: 1 1 14rem; display: flex; align-items: center; gap: var(--ui-space-3); min-height: 2.75rem; min-width: 0; font-size: var(--ui-text-sm); color: var(--ui-muted); }
.finder__sizes { flex: none; display: flex; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink); }
.finder__words { display: grid; min-width: 0; line-height: var(--ui-leading-tight); }
.finder__words b { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.finder__line > .ui-input { flex: 0 1 14rem; }

.finder__wall { display: grid; gap: var(--ui-space-1); padding: 0 var(--ui-space-5) var(--ui-space-5); }
.finder__group { display: grid; grid-template-columns: 9.5rem minmax(0, 1fr); align-items: start; }
.finder__title { font-size: var(--ui-text-sm); line-height: var(--_cell); color: var(--ui-muted); }
.finder__icons { display: flex; flex-wrap: wrap; }
/* The arrow keys bring no icon up behind the head. */
.finder__icon { scroll-margin-block-start: 6rem; display: inline-flex; align-items: center; justify-content: center; gap: var(--ui-space-2); min-width: var(--_cell); min-height: var(--_cell); padding: 0; border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink); font-size: var(--ui-text-sm); transition: background-color var(--ui-duration-fast) var(--ui-ease); }
/* With their names they stand in columns, two on a phone; a long name takes two of them. */
.finder__wall[data-named] .finder__icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(9.5rem, 100% / 2), 1fr)); }
.finder__wall[data-named] .finder__icon { justify-content: start; padding-inline: var(--_inset) var(--ui-space-2); line-height: var(--ui-leading-tight); text-align: start; }
.finder__wall[data-named] .finder__icon[data-long] { grid-column: span 2; }
.finder__icon > .ui-swap { flex: none; }
.finder__wall[data-named] .finder__icon > :nth-child(2) { min-width: 0; overflow-wrap: anywhere; }
/* The one that Enter copies. */
.finder__enter { color: var(--ui-muted); }
.finder__icon:focus-visible { outline-offset: -2px; background: var(--ui-surface-2); }
@media (hover: hover) { .finder__icon:hover { background: var(--ui-surface-2); } }
.finder__icon:active { background: var(--ui-surface-3); transition: none; }
.finder__icon[data-copied] .ui-swap { color: var(--ui-success); }

.finder__none { display: grid; grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; justify-items: start; gap: var(--ui-space-4); padding: var(--ui-space-4) var(--ui-space-5) var(--ui-space-6); }

@container (max-width: 40rem) {
  .finder__head, .finder__wall, .finder__none { padding-inline: var(--ui-space-4); }
  .finder__search { flex-basis: 100%; }
  /* As high as the longest name and what it means: a line more would push the wall away under the finger that presses. The icon itself is under it, in the size it has. */
  .finder__line { flex-basis: 8rem; min-height: 3lh; line-height: var(--ui-leading-tight); }
  .finder__line:has(> .ui-input) { flex: 1 1 100%; flex-wrap: wrap; }
  .finder__sizes { display: none; }
  .finder__wall { gap: var(--ui-space-3); }
  .finder__group { grid-template-columns: minmax(0, 1fr); }
  .finder__title { line-height: var(--ui-leading); }
  /* Six beside each other at most: with seven, four of the rows end in one icon alone. */
  .finder__wall:not([data-named]) .finder__icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(var(--_cell), 100% / 7 + 1px), 1fr)); }
  /* The whole of its column takes the press; the first icon stands under the title. */
  .finder__wall:not([data-named]) .finder__icon { justify-content: start; padding-inline-start: var(--_inset); }
  .finder__icon { scroll-margin-block-start: 11.5rem; }
  .finder__icons { margin-inline-start: calc(-1 * var(--_inset)); }
}
@container (max-width: 19rem) { .finder__line { min-height: 4lh; } }
@media (pointer: coarse) { .finder { --_cell: var(--ui-touch-min); } }
</style>
