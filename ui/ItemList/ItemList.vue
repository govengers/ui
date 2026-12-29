<script lang="ts">
export type { ItemGroup, ItemPull, ItemPulls, ListItem } from './items'
</script>

<script setup lang="ts" generic="Item extends ListItem">
// ItemList: what waits for a person, in rows of two lines, one of them the current one that stands open
// beside it. All rows are one stop of Tab; keys go from row to row. A row that leaves lets the others
// close up and hands the mark and the focus to the next; a new one waits while somebody is in the list.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import CutTip from '../Tooltip/CutTip.vue'
import { rememberFocus } from '../focus'
import { reveal, useGoOn, useMark, useRows } from '../rows'
import { useSelection } from '../selection'
import { useShortcuts, type Shortcut } from '../shortcuts'
import ItemRows from './ItemRows.vue'
import { heirOf, type ItemGroup, type ItemPulls, type ListItem } from './items'
import { errorText } from '../submit'
import { useHeld } from './useHeld'
import { usePull } from './usePull'

const props = withDefaults(defineProps<{
  /** Its name, for assistive technology and over its keys in the overview. */
  label: string
  /** The rows, or `groups` of them. */
  items?: readonly Item[] | undefined
  groups?: readonly ItemGroup<Item>[] | undefined
  /** What it is a list of: the tab, the search, the order. Another value is another list, which stands at once. */
  of?: string | number | undefined
  /** `false`: the arrow keys move the focus alone and Enter opens, where the row opens a page of its own. */
  follow?: boolean | undefined
  /** Rows can be ticked; `'only'`: that is all one does with them, so a press on a row ticks it. */
  selectable?: boolean | 'only' | undefined
  loading?: boolean | undefined
  loadingRows?: number | undefined
  /** Why it could not be read, as a sentence. Rows from before stay. */
  error?: string | undefined
  /** Bound by `@retry`. */
  onRetry?: (() => void) | undefined
  /** Attributes and listeners for a row: what `useDrag` binds. */
  rowAttrs?: ((item: Item) => Record<string, unknown>) | undefined
  /** What a finger does that pulls a row aside, to the right and to the left. */
  pulls?: ((item: Item) => ItemPulls | undefined) | undefined
  /** The level of the groups' headings. */
  level?: 2 | 3 | 4 | undefined
}>(), { items: () => [], follow: true, loadingRows: 6, level: 3 })
const emit = defineEmits<{ open: [item: Item] }>()

const current = defineModel<string | null>()
const selected = defineModel<string[]>('selected', { default: () => [] })
const folded = defineModel<string[]>('folded', { default: () => [] })
defineSlots<{
  lead?: (scope: { item: Item }) => unknown
  title?: (scope: { item: Item }) => unknown
  end?: (scope: { item: Item }) => unknown
  text?: (scope: { item: Item }) => unknown
  note?: (scope: { item: Item }) => unknown
  action?: (scope: { item: Item }) => unknown
  groupEnd?: (scope: { group: ItemGroup<Item> }) => unknown
  bulk?: (scope: { selected: string[] }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()
const uid = useId()
const root = useTemplateRef<HTMLElement>('root')

// ---- What stands there ----
const all = computed<readonly ItemGroup<Item>[]>(() => (props.groups ?? [{ id: '', label: '', items: props.items }]).filter(({ items, empty }) => items.length > 0 || empty !== undefined))
const { shown, waiting, release } = useHeld(root, () => all.value, () => props.of)
const isFolded = (group: ItemGroup<Item>): boolean => group.folds === true && folded.value.includes(group.id)
const order = computed(() => shown.value.flatMap(({ items }) => items.map(({ id }) => id)))
// ---- Pulled aside by a finger ----
const { pulled, begin, busy, refused, can, again, dismiss } = usePull(root, (id) => { const item = open.value.find((each) => each.id === id); return item && { title: item.title, pulls: props.pulls?.(item) } })
/** The rows one can go to: not one whose call is on its way. */
const open = computed(() => shown.value.flatMap((group) => (isFolded(group) ? [] : group.items)).filter(({ id }) => !busy.has(id)))
useRows(root, { of: () => props.of, ids: () => shown.value.flatMap((group) => [...(group.label ? [`head:${group.id}`] : []), ...(isFolded(group) ? [] : group.items.map(({ id }) => id))]), folded: () => shown.value.filter(isFolded).flatMap(({ items }) => items.map(({ id }) => id)) })
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
const nothing = computed(() => shown.value.length === 0)

function fold(group: ItemGroup<Item>): void {
  folded.value = isFolded(group) ? folded.value.filter((id) => id !== group.id) : [...folded.value, group.id]
}

// ---- The current one, and the one that Tab goes to ----
const { marked, mark } = useMark(current)
const visited = ref<string>()
// What the page made the current one is where the keys go on, not at a row they were at before.
watch(marked, (now) => { if (now !== visited.value) visited.value = undefined }, { flush: 'sync' })
const stop = computed(() => [visited.value, marked.value].find((id) => id != null && open.value.some((item) => item.id === id)) ?? open.value[0]?.id)

const rowOf = (id: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`) ?? null
const controlsOf = (row: Element | null): HTMLElement[] => [...row?.querySelectorAll<HTMLElement>('.ui-item__press, .ui-item__check input, .ui-item__action :is(a, button)') ?? []]
/** Which row holds the focus, and which of its controls. */
function placeOf(target: Element | null): { id: string; nth: number } | undefined {
  const row = root.value?.contains(target) ? target!.closest<HTMLElement>('[data-row]:not([data-row-head])') : null
  return row ? { id: row.dataset['row']!, nth: Math.max(0, controlsOf(row).indexOf(target as HTMLElement)) } : undefined
}
/** The same control of another row where it has one. */
function focusRow(id: string | undefined, nth?: number): void {
  const row = id === undefined ? null : rowOf(id)
  const controls = controlsOf(row)
  const control = (nth === undefined ? undefined : controls[nth]) ?? controls.find((each) => each.matches('.ui-item__press'))
  control?.focus({ preventScroll: true })
  if (row) reveal(row)
  // A list without a box of its own scrolls with the page, and so does one that is half out of sight.
  row?.scrollIntoView?.({ block: 'nearest' })
}
/** Puts the focus on a row, by default the current one. */
const focus = (id = stop.value): void => focusRow(id)
/** In sight, not in a folded group. */
const isOpen = (id: string): boolean => open.value.some((item) => item.id === id)
/** The current one is done with: marks the next in its group and takes the focus along. Call it before the row is moved. */
function next(): string | undefined {
  const to = marked.value == null ? open.value[0]?.id : heirOf(marked.value, shown.value, isOpen)
  const place = placeOf(document.activeElement)
  if (to !== undefined) mark(to)
  if (to !== undefined && place) void nextTick(() => focusRow(to, place.nth))
  return to
}
defineExpose({ focus, next })

/** Came into the list since it was another one, and nobody has been to it: the eye is taken there. */
const fresh = new Set<string>()
/** The one that is open stands in sight when the list comes, however long it is. */
function show(id: string | null | undefined): void {
  const row = id == null ? null : rowOf(id)
  if (row) reveal(row, fresh.delete(id!))
}
onMounted(() => show(marked.value))
const none = useTemplateRef<HTMLElement>('none')
useGoOn(none, { states: () => [props.loading, props.error, nothing.value], rows: () => !nothing.value, go: () => focusRow(stop.value) })
watch(current, (id) => { if (!placeOf(document.activeElement)) show(id) }, { flush: 'post' })

// ---- A row that is gone hands on what it had ----
let list = props.of
/** A copy: the page may take one out of its list instead of giving a new one. */
const shape = (): { items: { id: string }[] }[] => shown.value.map(({ items }) => ({ items: items.map(({ id }) => ({ id })) }))
let had = shape()
watch([shown, order], () => {
  const before = had
  had = shape()
  const now = new Set(order.value)
  const another = !Object.is(list, props.of)
  list = props.of
  const knew = new Set(before.flatMap(({ items }) => items.map(({ id }) => id)))
  if (another || knew.size === 0) fresh.clear()
  else for (const id of now) if (!knew.has(id)) fresh.add(id)
  const held = document.activeElement
  const place = placeOf(held)
  const was = before.some(({ items }) => items.some(({ id }) => id === marked.value))
  const gone = marked.value != null && was && !now.has(marked.value) && !another ? marked.value : undefined
  if (gone === undefined && !place) return
  const back = rememberFocus()
  void nextTick(async () => {
    // The page may have chosen another one itself.
    if (gone !== undefined && marked.value === gone) {
      const heir = heirOf(gone, before, isOpen)
      mark(heir ?? null)
      await nextTick()
    }
    // The focus went with the row, or with what stood open beside it.
    if (document.activeElement !== document.body || held === document.body) return
    const id = place === undefined || place.id === gone ? marked.value ?? undefined : now.has(place.id) ? place.id : heirOf(place.id, before, (other) => now.has(other))
    if (id !== undefined && rowOf(id)) focusRow(id, place?.nth)
    else back()
  })
})

// ---- Ticking ----
const selection = useSelection(selected, () => open.value.map(({ id }) => id))
const ticking = computed(() => Boolean(props.selectable) && selected.value.length > 0)
const has = (id: string): boolean => selection.chosen.value.has(id)
/** Ticked, and not to be seen: under another search, in a folded group. What is done with them is done with these, too. */
const away = computed(() => { const here = new Set(open.value.map(({ id }) => id)); return selected.value.filter((id) => !here.has(id)).length })
/** The row that was pressed since the last tick: a range begins there. */
let pressed: string | undefined
function tick(id: string, range: boolean): void {
  const from = pressed ?? (selection.last() === undefined ? marked.value : undefined)
  pressed = undefined
  if (!range) selection.toggle(id)
  else if (from != null && open.value.some((item) => item.id === from)) selection.step(from, id)
  else selection.extend(id)
}
function clear(): void {
  const last = selection.last()
  selected.value = []
  if (root.value?.querySelector('.ui-item-list__bar')?.contains(document.activeElement)) focusRow(last ?? stop.value)
}

// ---- What a pull did not do ----
/** "Not done: It runs, Kelder Street 14", and under it why. */
const why = computed(() => {
  if (!refused.value) return undefined
  const { label, title, failure } = refused.value
  // Under another search, or gone: it says what was not done, but nothing is done to what nobody sees. Nor is another thing done than the one it names.
  return { what: t('ui.changeFailed', { change: `${label}, ${title}` }), reason: errorText(failure, t), again: can(refused.value) }
})

// ---- What lies over the rows at the lower edge ----
const foot = useTemplateRef<HTMLElement>('foot')
/** How high it is: no key may bring a row under it. */
const covered = ref(0)
let sizes: ResizeObserver | undefined
onMounted(() => {
  sizes = new ResizeObserver(() => {
    const more = foot.value!.offsetHeight > covered.value
    covered.value = foot.value!.offsetHeight
    // It came up over the row somebody is at with the keys.
    const row = document.activeElement?.matches(':focus-visible') ? placeOf(document.activeElement) : undefined
    if (more && row) void nextTick(() => show(row.id))
  })
  sizes.observe(foot.value!)
})
onBeforeUnmount(() => sizes?.disconnect())

/** "2 new" hangs beside what stands at the end of the line under it, a time or an amount, not over it. In px from the edge. */
const beside = ref(0)
watch(() => waiting.value.length, () => {
  const box = root.value
  if (!box) return
  const { left, right, width } = box.getBoundingClientRect()
  const rtl = getComputedStyle(box).direction === 'rtl'
  const ends = [...box.querySelectorAll(box.querySelector('.ui-item-list__head') ? '.ui-item-list__head > :not(.ui-item-list__name)' : '.ui-item__end')].slice(0, 20)
  const far = Math.max(0, ...ends.map((end) => end.getBoundingClientRect()).filter((end) => end.width > 0).map((end) => (rtl ? end.right - left : right - end.left)))
  // Where hardly any room is left the names go before the figures.
  beside.value = far > width / 2 ? 0 : far
}, { flush: 'post' })

// ---- Presses and keys ----
function press(item: Item, event: MouseEvent): void {
  const mod = event.ctrlKey || event.metaKey
  if (props.selectable === 'only') return tick(item.id, event.shiftKey)
  if (props.selectable && (event.shiftKey || (mod && item.to === undefined))) {
    event.preventDefault()
    return tick(item.id, event.shiftKey)
  }
  if (mod) return
  pressed = item.id
  visited.value = item.id
  // Safari leaves a Button that is clicked without the focus, and then the keys go nowhere.
  if (!placeOf(document.activeElement)) (event.currentTarget as HTMLElement).focus({ preventScroll: true })
  mark(item.id)
  emit('open', item)
}
function step(event: KeyboardEvent, to: number | 'first' | 'last', range = false): void {
  const ids = open.value.map(({ id }) => id)
  const place = placeOf(document.activeElement)
  const at = place ? ids.indexOf(place.id) : ids.indexOf(stop.value ?? '') - 1
  const goal = ids[to === 'first' ? 0 : to === 'last' ? ids.length - 1 : Math.min(ids.length - 1, Math.max(0, at + to))]
  if (goal === undefined || goal === place?.id) return
  if (range && place) selection.step(place.id, goal)
  visited.value = goal
  if (props.follow && !range) mark(goal, event.repeat)
  void nextTick(() => focusRow(goal, place?.nth))
}
const here = (): string | undefined => placeOf(document.activeElement)?.id
useShortcuts(() => props.label, () => [
  { keys: ['arrowdown', 'j'], label: t('ui.itemNext'), repeat: true, run: (event) => step(event, 1) },
  { keys: ['arrowup', 'k'], label: t('ui.itemPrevious'), repeat: true, run: (event) => step(event, -1) },
  { keys: 'home', label: t('ui.itemFirst'), run: (event) => step(event, 'first') },
  { keys: 'end', label: t('ui.itemLast'), run: (event) => step(event, 'last') },
  ...(props.selectable ? [
    { keys: 'x', label: t('ui.itemTick'), run: () => { const id = here(); if (id !== undefined) tick(id, false) } },
    { keys: ['shift+arrowdown', 'shift+j'], label: t('ui.itemExtendDown'), repeat: true, run: (event) => step(event, 1, true) },
    { keys: ['shift+arrowup', 'shift+k'], label: t('ui.itemExtendUp'), repeat: true, run: (event) => step(event, -1, true) },
    { keys: 'mod+a', label: t('ui.selectAll'), run: () => { selected.value = [...new Set([...selected.value, ...open.value.map(({ id }) => id)])] } },
    { keys: 'escape', label: t('ui.itemUntick'), when: ticking.value && props.selectable !== 'only', run: clear },
  ] satisfies Shortcut[] : []),
], { scope: root })

// In Panes J and K go on while one reads what is open, like in every mailbox: the focus stays there. They are there
// from the first moment, before anything has the focus, where no other list on the page could be meant.
const reader = ref<HTMLElement | null>(null)
const reach = (): HTMLElement | null => (reader.value && document.querySelectorAll('.ui-panes').length === 1 ? document.documentElement : reader.value)
onMounted(() => { reader.value = root.value?.closest('[data-pane="list"]')?.closest<HTMLElement>('.ui-panes') ?? null })
function turn(event: KeyboardEvent, by: 1 | -1): void {
  const to = open.value[open.value.findIndex(({ id }) => id === marked.value) + by]
  if (!to) return
  mark(to.id, event.repeat)
  visited.value = to.id
}
useShortcuts(() => props.label, () => [
  { keys: 'j', label: t('ui.itemNext'), repeat: true, when: props.follow && marked.value != null, run: (event) => turn(event, 1) },
  { keys: 'k', label: t('ui.itemPrevious'), repeat: true, when: props.follow && marked.value != null, run: (event) => turn(event, -1) },
], { scope: reach, listed: false })

/** A held Enter, and the second half of a double click after the rows closed up, are meant for a row that is gone. */
let changed = 0
watch(() => order.value.join('\n'), () => { changed = performance.now() }, { flush: 'post' })
/** The row the first press was on: twice on the same one is meant. */
let first: string | undefined
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}
function onSecond(event: MouseEvent): void {
  const id = placeOf(event.target as Element)?.id
  if (event.detail < 2) first = id
  if (event.detail < 2 || id === first || performance.now() - changed > 400) return
  // The focus stays where the first press took it, too.
  event.preventDefault()
  event.stopPropagation()
}
function onFocusin(event: FocusEvent): void {
  visited.value = placeOf(event.target as Element)?.id ?? visited.value
}
async function letIn(): Promise<void> {
  const [first] = waiting.value
  release()
  await nextTick()
  if (first !== undefined) focusRow(first)
}
</script>

<template>
  <div ref="root" class="ui-item-list" role="group" :aria-label="label" :aria-busy="loading || undefined" :data-ticking="ticking || undefined" :data-selectable="selectable || undefined" :data-acts="$slots.action !== undefined || undefined" :data-pulls="pulls !== undefined || undefined" :style="{ '--_foot': `${covered}px`, '--_beside': `${beside}px` }" @keydown="onKeydown" @mousedown.capture="onSecond" @click.capture="onSecond" @pointerdown="pulls && begin($event)" @focusin="onFocusin">
    <div class="ui-item-list__new" role="status"><Transition name="ui-item-list-new"><Button v-if="waiting.length > 0" size="sm" @click="letIn"><template #icon><Icon name="arrow-up" size="sm" /></template>{{ t('ui.itemsNew', { n: number(waiting.length) }, waiting.length) }}</Button></Transition></div>

    <Skeleton v-if="loading && nothing && !error" class="ui-item-list__wait" shape="row" :lead="$slots.lead ? 'square' : 'none'" :count="loadingRows" />
    <div v-else-if="nothing" ref="none" class="ui-item-list__none" :role="error ? 'alert' : undefined">
      <template v-if="error"><p>{{ error }}</p><Button v-if="onRetry" size="sm" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button></template>
      <slot v-else name="empty"><p>{{ t('ui.noResults') }}</p></slot>
    </div>

    <section v-for="(group, index) in shown" :key="group.id" class="ui-item-list__group" :aria-labelledby="group.label ? `${uid}-${index}` : undefined">
      <div v-if="group.label" class="ui-item-list__head" :data-row="`head:${group.id}`" data-row-head>
        <component :is="`h${level}`" :id="`${uid}-${index}`" class="ui-item-list__name">
          <button v-if="group.folds" type="button" class="ui-item-list__fold" :aria-expanded="!isFolded(group)" @click="fold(group)"><Icon name="chevron-right" size="sm" class="ui-item-list__chevron" />{{ group.label }}</button>
          <template v-else>{{ group.label }}</template>
          <span v-if="group.count !== false" class="ui-item-list__count">{{ number(group.count ?? group.items.length) }}</span>
        </component>
        <slot name="groupEnd" :group="group" />
      </div>
      <p v-if="group.items.length === 0" class="ui-item-list__quiet">{{ group.empty }}</p>
      <ItemRows v-else-if="!isFolded(group)" class="ui-item-list__rows" :items="group.items" :label="group.label ? undefined : label" :marked="marked" :stop="stop" :selectable="selectable" :has="has" :row-attrs="rowAttrs" @press="press" @tick="tick">
        <template v-if="$slots.lead" #lead="{ item }"><slot name="lead" :item="item" /></template>
        <template v-if="$slots.title" #title="{ item }"><slot name="title" :item="item" /></template>
        <template v-if="$slots.end" #end="{ item }"><slot name="end" :item="item" /></template>
        <template v-if="$slots.text" #text="{ item }"><slot name="text" :item="item" /></template>
        <template v-if="$slots.note" #note="{ item }"><slot name="note" :item="item" /></template>
        <template v-if="$slots.action" #action="{ item }"><slot name="action" :item="item" /></template>
      </ItemRows>
    </section>

    <div v-if="pulled" class="ui-item-list__pull" :data-side="pulled.side" :data-far="pulled.far" :data-tone="pulled.pull.tone ?? (pulled.side === 'right' ? 'primary' : 'neutral')" :style="{ top: `${pulled.top}px`, height: `${pulled.height}px` }" aria-hidden="true"><Icon :name="pulled.pull.icon" /><span>{{ pulled.pull.label }}</span></div>
    <div ref="foot" class="ui-item-list__foot">
      <div v-if="why" class="ui-item-list__stale" role="alert"><Icon name="circle-exclamation-point" size="sm" /><p>{{ why.what }}<br>{{ why.reason }}</p><Button v-if="why.again" size="sm" @click="again">{{ t('ui.retry') }}</Button><Button variant="ghost" size="sm" :label="t('ui.close')" @click="dismiss"><template #icon><Icon name="x" size="sm" /></template></Button></div>
      <div v-if="error && !nothing" class="ui-item-list__stale" role="alert"><Icon name="circle-exclamation-point" size="sm" /><p>{{ error }}</p><Button v-if="onRetry" size="sm" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button></div>
      <Transition name="ui-item-list-bar">
        <div v-if="ticking" class="ui-item-list__bar" role="group" :aria-label="t('ui.selection')">
          <!-- The way out stands at the count, as in a Table: where what can be done takes a line of its own, it does not go along. -->
          <div class="ui-item-list__lead">
            <span class="ui-item-list__words" aria-live="polite">{{ away > 0 ? t('ui.selectedAway', { n: number(selected.length), away: number(away) }) : t('ui.selectedCount', { n: number(selected.length) }) }}</span>
            <Button variant="ghost" size="sm" :label="t('ui.itemUntick')" @click="clear"><template #icon><Icon name="x" size="sm" /></template></Button>
          </div>
          <slot name="bulk" :selected="selected" />
        </div>
      </Transition>
    </div>
    <CutTip :root="root" row=".ui-item" cell=".ui-item__press" text=".ui-item__title, .ui-item__text" />
  </div>
</template>

<style scoped src="./ItemList.css"></style>
