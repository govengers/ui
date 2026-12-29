<script setup lang="ts">
// FilterBar: the row over a list. Search, the filters, what is set as chips, and at the end the tools of
// the view. The chips stand in the row while all of them have room, else in a line of their own under it. In a
// narrow place a search and one button are left of the row, which opens a sheet with the order, every filter
// and the tools as rows. What stands in it stays mounted either way, so nothing is lost when a tablet is turned.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, toRef, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import { howManyFit, roomTaken, widthOf } from '../fit'
import { inSentence } from '../format'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Sheet from '../Sheet/Sheet.vue'
import { filterBarKey, useNarrowings, type FilterPage, type Order, type OrderColumn } from './bar'
import FilterOrder from './FilterOrder.vue'
import FilterRow from './FilterRow.vue'

const props = defineProps<{
  searchable?: boolean | undefined
  /** Name and placeholder of the search: "Search customers". */
  searchLabel?: string | undefined
  /** What the list can be put in order by. Only a narrow bar shows it: a wide list has heads to press. */
  orderBy?: readonly OrderColumn[] | undefined
  /** How many records are left, for the button that closes the sheet. */
  total?: number | null | undefined
  /** What is counted, in the form that fits `total`: "customers". */
  noun?: string | undefined
  /** `total` is that of the question before: the new one is on its way. */
  old?: boolean | undefined
  /** The one FilterRow in it, by its id: a narrow bar calls its button by its name and opens it at once, not a list of one. */
  only?: FilterPage | undefined
}>()
const search = defineModel<string>('search', { default: '' })
const order = defineModel<Order | null>('order', { default: null })
/** "Clear all" was pressed; the pieces in the bar are empty by then. */
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default?: () => unknown; end?: () => unknown }>()

const { t, locale } = useI18n()
const slots = useSlots()
const { words, clear, join } = useNarrowings()

// ---- how much room there is: of its own, a list may stand beside a panel ----
const root = ref<HTMLElement | null>(null)
/** What the search has where there is room, in rem: its `max-width` below. */
const room = 20
/** In rem; 0 while nobody can say. */
const width = ref(0)
const narrow = computed(() => width.value > 0 && (stays.value || width.value <= 34))
// In a box as wide as its content each form makes the box so wide that the other one is right, and it would turn
// for ever. After four turns in a moment it stays narrow, which fits everywhere, until the window is another one.
const stays = ref(false)
const released = () => { stays.value = false }
let turns = 0
let calm: ReturnType<typeof setTimeout> | undefined
watch(narrow, () => {
  turns += 1
  clearTimeout(calm)
  calm = setTimeout(() => { turns = 0 }, 200)
  if (turns > 3) stays.value = true
}, { flush: 'sync' })
const filters = ref<HTMLElement | null>(null)
const end = ref<HTMLElement | null>(null)
const line = ref<HTMLElement | null>(null)
/** The chips have the line under the row: all of them or none, and nothing in the row gives way for them. */
const under = ref(false)
/** Narrow: how many chips are left out, after the first three. What narrows the list is read, not looked for. */
const away = ref(0)
const taken = inject(roomTaken, () => 0)
function measure(): void {
  const box = root.value
  if (!box) return
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  width.value = box.clientWidth / rem
  const things = [box.querySelector(':scope > .ui-filter-bar__more'), filters.value, end.value, ...line.value?.querySelectorAll('.ui-filter-chip, .ui-filter-bar__clear') ?? []].flatMap((thing) => (thing && widthOf(thing)) || [])
  const widths = props.searchable ? [room * rem, ...things] : things
  away.value = narrow.value ? Math.max(0, (chips.value?.querySelectorAll('.ui-filter-chip').length ?? 0) - 3) : 0
  under.value = howManyFit({ widths, room: box.clientWidth - taken(), gap: parseFloat(getComputedStyle(box).columnGap) || 0 }) < widths.length
}
let observer: ResizeObserver | undefined
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  for (const box of [root.value, filters.value, end.value]) observer.observe(box!)
  addEventListener('resize', released)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  removeEventListener('resize', released)
  clearTimeout(calm)
})

// ---- the sheet: a list of rows, and the page of one of them ----
const opened = ref(false)
const page = ref<FilterPage | null>(null)
/** From a page back to the list: it comes from its side as the page did. */
const returned = ref(false)
const rows = ref<HTMLElement | null>(null)
const head = ref<HTMLElement | null>(null)
const chips = ref<HTMLElement | null>(null)
function open(to?: FilterPage): void {
  const turned = opened.value
  page.value = to ?? props.only ?? null
  returned.value = false
  opened.value = true
  if (turned) void nextTick(() => head.value?.querySelector<HTMLElement>('button')?.focus())
}
function back(): void {
  const from = page.value?.id
  page.value = null
  returned.value = true
  void nextTick(() => root.value?.querySelector<HTMLElement>(`[data-row="${from}"]`)?.focus())
}
const focus = (): void => root.value?.querySelector<HTMLElement>('[data-action="filter"]')?.focus()
// Before the next picture: a chip never stands in the row first and jumps then.
watch([words, narrow], measure, { flush: 'post' })
const count = computed(() => new Intl.NumberFormat(locale.value).format(props.total ?? 0))
const found = computed(() => (props.total == null ? undefined : props.noun ? `${count.value} ${props.noun}` : t('ui.resultCount', { n: count.value }, props.total)))
provide(filterBarKey, { narrow, chips, page, opened, found, old: toRef(() => props.old === true), order, open, back, join, focus })

const orders = computed(() => props.orderBy?.filter(({ sortable }) => sortable !== false) ?? [])
const ordered = computed(() => {
  const column = orders.value.find(({ key }) => key === order.value?.key)
  if (!column) return undefined
  const [asc, desc] = column.words ?? [t('ui.sortAscending'), t('ui.sortDescending')]
  return `${column.label}, ${inSentence(order.value!.direction === 'asc' ? asc : desc, locale.value)}`
})
const more = computed(() => narrow.value && (orders.value.length > 0 || slots['default'] !== undefined || slots['end'] !== undefined))
const name = computed(() => props.only?.name ?? t(orders.value.length > 0 ? 'ui.filterAndSort' : 'ui.filters'))
const asks = computed(() => props.searchLabel ?? t('ui.search'))
/** On a phone the button has its words where those of the search stand whole beside them, in rem: about half of one for a letter, and what is around the two. */
const spoken = computed(() => !props.searchable || width.value >= Math.max(21, 7.75 + asks.value.length * 0.49 + name.value.length * 0.39))
const show = computed(() => {
  if (props.total == null || page.value?.tool) return t('ui.done')
  return props.total > 0 && props.noun ? t('ui.showWhat', { what: found.value }) : t('ui.showResults', { n: count.value }, props.total)
})

function clearAll(): void {
  focus()
  clear()
  emit('clear')
}
defineExpose({ words, clear: clearAll, focus })
</script>

<template>
  <div ref="root" class="ui-filter-bar" :data-narrow="narrow || undefined" :data-under="(!narrow && under) || undefined" role="search">
    <Input v-if="searchable" v-model="search" type="search" name="search" class="ui-filter-bar__search" :placeholder="asks" :aria-label="asks" />
    <Button v-if="more" class="ui-filter-bar__more" data-action="filter" aria-haspopup="dialog" :aria-expanded="opened" :label="spoken ? undefined : name" @click="open()">
      <!-- With a number behind the words the search beside it needs the room more. -->
      <template v-if="!searchable || !spoken || !words.length" #icon><Icon :name="orders.length > 0 ? 'sliders-horizontal' : 'funnel'" /></template>
      <template v-if="spoken" #default>{{ name }}</template>
      <template v-if="words.length" #trailing><Badge variant="accent" size="sm" :count="words.length" /></template>
    </Button>
    <div v-show="!narrow" ref="filters" class="ui-filter-bar__filters"><Teleport :to="rows" :disabled="!narrow || !rows"><slot /></Teleport></div>
    <div v-show="words.length > 0" ref="line" class="ui-filter-bar__line" :data-beside="(narrow && !searchable && !under) || undefined">
      <div ref="chips" class="ui-filter-bar__chips" />
      <Button v-if="away > 0" size="sm" class="ui-filter-bar__away" @click="open()">{{ t('ui.andMore', { n: away }) }}</Button>
      <Button v-if="words.length > 1" variant="ghost" size="sm" class="ui-filter-bar__clear" @click="clearAll">{{ t('ui.clearAll') }}</Button>
    </div>
    <div v-show="!narrow" ref="end" class="ui-filter-bar__end"><Teleport :to="rows" :disabled="!narrow || !rows"><slot name="end" /></Teleport></div>

    <Sheet v-if="more" v-model="opened" :title="page?.name ?? name">
      <template v-if="page && page.id !== only?.id" #header>
        <div ref="head" class="ui-filter-bar__head">
          <Button variant="ghost" :label="t('ui.back')" class="ui-filter-bar__back" @click="back"><template #icon><Icon name="chevron-left" /></template></Button>
          <h2 class="ui-filter-bar__title">{{ page.name }}</h2>
        </div>
      </template>
      <div class="ui-filter-bar__sheet" :class="{ 'ui-turn': returned }" data-turn="back" :data-page="page?.id">
        <p class="ui-visually-hidden" role="status">{{ old ? '' : found }}</p>
        <FilterRow v-if="orders.length" :name="t('ui.sortBy')" :value="ordered" tool><FilterOrder v-model="order" :columns="orders" /></FilterRow>
        <div ref="rows" class="ui-filter-bar__rows" :data-page="page ? '' : undefined" />
      </div>
      <template #actions="{ close }">
        <Button v-if="words.length && !page" variant="ghost" @click="clearAll">{{ t('ui.clearAll') }}</Button>
        <Button variant="primary" class="ui-filter-bar__show" @click="close"><span class="ui-filter-bar__count" :data-old="(old && !page?.tool) || undefined">{{ show }}</span></Button>
      </template>
    </Sheet>
  </div>
</template>

<style scoped>
.ui-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); min-width: 0; }
.ui-filter-bar__search { flex: 1 1 10rem; min-width: 0; max-width: 20rem; }
.ui-filter-bar__filters, .ui-filter-bar__end { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); min-width: 0; }
.ui-filter-bar__end { margin-inline-start: auto; }
:is(.ui-filter-bar__filters, .ui-filter-bar__end):empty { display: none; }
.ui-filter-bar__line { display: flex; align-items: center; gap: var(--ui-space-2); min-width: 0; }
.ui-filter-bar__chips { display: contents; }
.ui-filter-bar__line :deep(.ui-filter-chip) { flex: none; }
/* "Clear all" stays at the end of the first of these lines, never alone in one of its own. */
.ui-filter-bar[data-under] > .ui-filter-bar__line { order: 1; flex: 0 0 100%; align-items: start; }
.ui-filter-bar[data-under] > .ui-filter-bar__line > .ui-filter-bar__chips { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); min-width: 0; }
.ui-filter-bar[data-under] .ui-filter-bar__clear { flex: none; }

.ui-filter-bar[data-narrow] > .ui-filter-bar__search { flex: 1 1 0; max-width: none; }
.ui-filter-bar__more { flex: none; }
.ui-filter-bar > .ui-filter-bar__more[data-icon-only] { width: auto; padding-inline: var(--ui-space-3); }
/* All of them can be read: they wrap, and from the fourth on they are behind "2 more". Without a search they stand beside the button if all have room there. */
.ui-filter-bar[data-narrow] > .ui-filter-bar__line { flex: 0 0 100%; flex-wrap: wrap; }
.ui-filter-bar[data-narrow] > .ui-filter-bar__line > .ui-filter-bar__chips > :deep(.ui-filter-chip) { flex: 0 1 auto; max-width: 100%; }
.ui-filter-bar[data-narrow] > .ui-filter-bar__line > .ui-filter-bar__chips > :deep(.ui-filter-chip:nth-child(n + 4)) { display: none; }
.ui-filter-bar[data-narrow] > .ui-filter-bar__line[data-beside] { flex: 1 1 0; }

.ui-filter-bar__head { display: flex; align-items: center; gap: var(--ui-space-1); }
.ui-filter-bar__back { margin-inline-start: calc((var(--ui-control-h) - var(--ui-icon-md)) / -2); margin-block: calc((var(--ui-text-lg) * var(--ui-leading-tight) - var(--ui-control-h)) / 2); }
.ui-filter-bar__title { font-size: var(--ui-text-lg); }
/* As high on every page, also under a long one, which the body scrolls: the foot stays under the thumb and the top stands still. */
.ui-filter-bar__sheet { --ui-filter-page-h: min(22rem, 55dvh); height: var(--ui-filter-page-h); margin-inline: calc(-1 * var(--ui-space-3)); padding-inline: var(--ui-space-3); overflow-x: clip; }
.ui-filter-bar__rows > :deep(:not(.ui-filter-row, .ui-filter-row__page)) { margin-block-start: var(--ui-space-3); }
.ui-filter-bar__rows[data-page] > :deep(:not(.ui-filter-row__page)) { display: none; }
.ui-filter-bar__show { margin-inline-start: auto; }
.ui-filter-bar__count { transition: opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-filter-bar__count[data-old] { opacity: 0.6; transition-delay: var(--ui-loading-delay); }

/* On paper stands what the list was narrowed to, or a part of it reads like the whole. */
@media print {
  .ui-filter-bar > :is(.ui-filter-bar__more, .ui-filter-bar__filters, .ui-filter-bar__end), .ui-filter-bar__search:has(:placeholder-shown), .ui-filter-bar__search > :deep(.ui-input__button), .ui-filter-bar .ui-filter-bar__line > .ui-button { display: none; }
  .ui-filter-bar[data-narrow] > .ui-filter-bar__line > .ui-filter-bar__chips > :deep(.ui-filter-chip.ui-filter-chip) { display: inline-flex; }
}
</style>
