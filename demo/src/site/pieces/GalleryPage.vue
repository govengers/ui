<script setup lang="ts">
// Every piece as it looks now, by what it is for. The groups stand beside it, typing narrows it by the
// words people use, and the address keeps both.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { elsewhere } from 'virtual:catalog'
import { groups, pieces } from 'virtual:pieces'
import Input from '../../../../ui/Input/Input.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import NavList from '../../../../ui/NavList/NavList.vue'
import type { NavItem } from '../../../../ui/NavList/nav'
import Select from '../../../../ui/Select/Select.vue'
import Button from '../../../../ui/Button/Button.vue'
import { findElsewhere, findPieces, isCalled } from '../search/find'
import { phone } from '../screen'
import { useArrival } from './arrival'
import { columnsIn, packed, ranked, span } from './gallery'
import { anchorOf, groupTitle } from './groups'
import PieceTile from './PieceTile.vue'
import { useSpy } from './spy'
import type { Entry } from './types'

const route = useRoute()
const router = useRouter()

/** The address decides: a link to a group takes the words with it, and only typing writes them there. */
const inAddress = (): string => String(route.query['find'] ?? '')
const text = ref(inAddress())
watch(text, find => { if (find.trim() !== inAddress().trim()) void router.replace({ query: find.trim() ? { find } : {}, hash: '' }) })
/** What was found stands at the start of the page: whoever types from further down gets there, and keeps the focus in the field. After Back the page stands where it was left. */
watch(text, () => { if (window.scrollY > 0 && field.value?.$el.contains(document.activeElement)) void nextTick(() => window.scrollTo({ top: 0, behavior: 'instant' })) })
watch(inAddress, find => { if (find.trim() !== text.value.trim()) text.value = find })

const hits = computed(() => findPieces(pieces, text.value, pieces.length))
/** What people look for and is not here, with the pieces to take instead in front of everything else. Whoever types the name of a piece is not told what is missing beside it. */
const instead = computed(() => (pieces.some(({ name }) => isCalled(name, text.value)) ? [] : findElsewhere(elsewhere, text.value)))
const found = computed(() => {
  const named = pieces.filter(({ name }) => instead.value.some(({ thing }) => thing.pieces.includes(name)))
  return [...named.map(thing => ({ thing, by: undefined })), ...hits.value.filter(({ thing }) => !named.includes(thing))]
})
/** "none, the collection has no marketing pages" is a reason, not a thing to take. */
const adviceOf = (use: string): string => (use.startsWith('none, ') ? `${use[6]!.toUpperCase()}${use.slice(7)}.` : `Take this: ${use}.`)
const searching = computed(() => text.value.trim() !== '')

const grid = ref<HTMLElement>()
const columns = ref(3)
const sizes = new ResizeObserver(([entry]) => { if (entry) columns.value = columnsIn(entry.contentRect.width, 270, 24, 4) })
onMounted(() => sizes.observe(grid.value!))
useArrival(grid)
onBeforeUnmount(() => sizes.disconnect())

type Row = { key: string; group?: (typeof groups)[number]; entry?: Entry; by?: string | undefined }
/** Headings and tiles in one list, so that a tile keeps its live picture while the list narrows. */
const rows = computed<Row[]>(() => searching.value
  ? ranked(found.value.map(({ thing, by }) => ({ ...thing, thing, by })), columns.value).map(({ thing, by }) => ({ key: thing.path, entry: thing, by }))
  : groups.flatMap(group => [{ key: `# ${group}`, group }, ...packed(pieces.filter(piece => piece.group === group), columns.value).map(entry => ({ key: entry.path, entry }))]))

const seen = useSpy(() => (searching.value ? [] : groups.map(anchorOf)))
const entries = groups.map(group => ({ label: groupTitle(group), to: { path: '/components', hash: `#${anchorOf(group)}` }, id: anchorOf(group) }) satisfies NavItem)
const count = new Map(groups.map(group => [anchorOf(group) as string | undefined, pieces.filter(piece => piece.group === group).length]))
const current = computed(() => (searching.value ? null : entries.find(({ id }) => id === seen.value) ?? null))

const jump = computed({
  get: () => (searching.value ? null : seen.value ?? null),
  set: id => { if (id) void router.push({ query: {}, hash: `#${id}` }) },
})
/** The first one without a picture opens a row: words do not stand beside pictures. */
const place = (row: Row, index: number): string => {
  if (searching.value && index === 0 && !row.entry!.preview) return '1 / -1'
  const across = `span ${span(row.entry!, columns.value)}`
  return !row.entry!.preview && (rows.value[index - 1]?.entry?.preview ?? true) ? `1 / ${across}` : across
}
const field = useTemplateRef<InstanceType<typeof Input>>('field')
/** The button goes with the search: the next thing somebody does is typing something else. */
function all(): void {
  text.value = ''
  void nextTick(() => field.value?.focus())
}
</script>

<template>
  <article class="gallery" data-page="components">
    <header class="head">
      <h1>Components</h1>
      <p>{{ pieces.length }} pieces, from a button to a whole page. You copy the files, and they are yours.</p>
    </header>

    <aside class="side">
      <div class="tools" :data-searching="searching || undefined">
        <Input ref="field" v-model="text" type="search" name="find" aria-label="Find a piece" :placeholder="phone ? 'Find' : 'Find a piece'"><template #prefix><Icon name="search" /></template></Input>
        <Select v-if="phone && !searching" v-model="jump" name="group" aria-label="Group" placeholder="All groups" :options="entries.map(({ id, label }) => ({ value: id, label: `${label} (${count.get(id)})` }))" />
      </div>
      <!-- Beside what was found the groups are in the way: fifteen links before the first result. -->
      <NavList v-if="!phone && !searching" class="groups" :entries="entries" label="Groups of pieces" size="sm" :current="current">
        <template #trail="{ item }"><span class="count">{{ count.get(item.id) }}</span></template>
      </NavList>
    </aside>

    <div ref="grid" class="grid" :style="{ '--columns': columns }">
      <div v-if="searching" class="found" role="status">
        <p v-for="{ thing, by } in instead" :key="by"><strong>No {{ by }} here.</strong> {{ adviceOf(thing.use) }}</p>
        <h2 v-if="instead.length === 0 && hits.length > 0">{{ hits.length }} {{ hits.length === 1 ? 'piece' : 'pieces' }} for “{{ text.trim() }}”</h2>
        <p v-else-if="instead.length === 0">Nothing here is called “{{ text.trim() }}”. Try what it does: “choose a date”, “side panel”, “upload”.</p>
      </div>
      <template v-for="(row, index) in rows" :key="row.key">
        <h2 v-if="row.group" :id="anchorOf(row.group)" tabindex="-1">{{ groupTitle(row.group) }}</h2>
        <PieceTile v-else-if="row.entry" :entry="row.entry" :by="isCalled(row.by ?? '', text) ? undefined : row.by" :style="{ gridColumn: place(row, index) }" />
      </template>
      <Button v-if="searching" class="back" @click="all">Show all {{ pieces.length }} pieces</Button>
    </div>
  </article>
</template>

<style scoped>
/* The list beside it may be taller than what was found: the head keeps its height. */
.gallery { display: grid; grid-template: auto 1fr / 14rem minmax(0, 1fr); column-gap: var(--ui-space-8); align-items: start; }
.head { grid-column: 2; margin-block-end: var(--ui-space-2); }
h1 { font-size: var(--ui-text-2xl); }
.head p { margin-block-start: var(--ui-space-2); color: var(--ui-muted); }
.side { grid-column: 1; grid-row: 1 / span 2; position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-space-5)); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.groups { max-height: calc(100dvh - var(--ui-sticky-top) - 7rem); overflow-y: auto; overscroll-behavior: contain; }
.count { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.grid { grid-column: 2; display: grid; grid-template-columns: repeat(calc(var(--columns) * 2), minmax(0, 1fr)); gap: var(--ui-space-8) var(--ui-space-6); }
.grid > :is(h2, .found) { grid-column: 1 / -1; }
.found h2 { color: var(--ui-ink-2); font-family: inherit; font-size: inherit; font-weight: inherit; letter-spacing: inherit; }
.grid > h2 { margin-block: var(--ui-space-6) calc(-1 * var(--ui-space-3)); font-size: var(--ui-text-xl); scroll-margin-block-start: var(--ui-space-4); }
.found { display: grid; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); color: var(--ui-ink-2); }
.found strong { color: var(--ui-ink); }
.back { grid-column: 1 / -1; justify-self: start; }
@media (max-width: 64rem) {
  .gallery { grid-template-columns: 12rem minmax(0, 1fr); column-gap: var(--ui-space-6); }
}
@media (max-width: 48rem) {
  .gallery { grid-template: none / minmax(0, 1fr); }
  .head, .grid { grid-column: 1; }
  .side { grid-row: auto; top: var(--ui-sticky-top); z-index: var(--ui-z-sticky); margin-inline: calc(-1 * var(--ui-page-p)); padding: var(--ui-space-2) var(--ui-page-p); background: var(--ui-bg); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  .tools { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: var(--ui-space-2); }
  .tools[data-searching] { grid-template-columns: minmax(0, 1fr); }
  .grid { --picture-h: 13rem; }
}
</style>
