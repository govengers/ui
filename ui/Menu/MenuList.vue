<script setup lang="ts">
// MenuList: the entries of a menu and the one mark that goes over them, by arrows, letters or the
// pointer. The menu behind an entry opens beside it; where a finger points or there is no room beside,
// it takes the place of the list, with a way back.
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useKeptFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import { follow } from '../place'
import { worksNow } from '../shortcuts'
import { sectionsOf, towards, typedEntry, type MenuEntry, type MenuItem, type Point } from './menu'
import MenuRow from './MenuRow.vue'

const props = defineProps<{
  entries: readonly MenuEntry[]
  /** The entry this list stands behind, where it took its place. */
  back?: string | undefined
}>()
/** `stays`: something was turned on or off, and more may follow. */
const emit = defineEmits<{ choose: [item: MenuItem, stays: boolean]; back: [] }>()

/** What a list lets the one above it do. */
interface Level { enter: (at?: 'first' | 'last') => void; key: (event: KeyboardEvent) => void; holds: () => boolean }

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)
const sections = computed(() => sectionsOf(props.entries))
const flat = computed(() => sections.value.flatMap(({ items }) => items))
const signs = computed(() => flat.value.some(({ icon, checked, items }) => icon !== undefined || (checked !== undefined && !items)))

const rows = (): HTMLElement[] => [...list.value?.querySelectorAll<HTMLElement>('.ui-menu__item, .ui-menu__back') ?? []]
/** The row of an entry; the way back stands before the first. */
const rowOf = (label: string): HTMLElement | undefined => rows()[flat.value.findIndex((item) => item.label === label) + (props.back ? 1 : 0)]
const itemOf = (row: Element): MenuItem | undefined => flat.value[rows().indexOf(row as HTMLElement) - (props.back ? 1 : 0)]

// ---- entries that come and go while it is open

/** By its text, not by its place: what has the focus is never turned into another action. */
const keyOf = (items: readonly MenuItem[], index: number): string | number => items.findIndex(({ label }) => label === items[index]!.label) === index ? items[index]!.label : index

/** The text of the row that has the mark before a change. */
let marked: string | undefined
onBeforeUpdate(() => {
  const row = document.activeElement?.closest('.ui-menu__item')
  marked = row && list.value?.contains(row) ? row.querySelector('.ui-menu__text > span')?.textContent : undefined
})
// The mark stays with its entry. Is that gone, nothing has it: whatever stands there now is not what was meant.
useKeptFocus(root, () => (marked === undefined ? undefined : rowOf(marked)))

// ---- the menu behind an entry

const opened = ref<string>()
/** It takes the place of this list instead of standing beside it. */
const inPlace = ref(false)
const width = ref<number>()
/** Where a finger points, or no second list has room beside the first. */
const takesPlace = (): boolean => matchMedia('(pointer: coarse), (max-width: 48rem)').matches
// The last one that came: a list that goes in the same moment tells of it later.
const levels = new Map<string, Level>()
const panels = new Map<string, HTMLElement>()
let leave = (): void => undefined

/** `resting`: a pointer rests on the entry. That takes no list away, only a press does. */
async function openBehind(label: string, mark: boolean, resting = false): Promise<void> {
  clearTimeout(soon)
  if (opened.value !== label) {
    closeBehind()
    inPlace.value = takesPlace()
    width.value = root.value?.offsetWidth
    opened.value = label
    // The list that comes in is there after the render; so is a panel beside, where the window was narrow until now.
    if (inPlace.value || !panels.has(label)) await nextTick()
    if (opened.value !== label) return
    if (!inPlace.value && !beside(label)) {
      if (resting) return closeBehind()
      inPlace.value = true
      await nextTick()
      if (opened.value !== label) return
    }
  }
  if (mark) levels.get(label)?.enter('first')
  else if (inPlace.value) levels.get(label)?.enter()
}

/** False where neither side of this list has room for the one behind the entry. */
function beside(label: string): boolean {
  const panel = panels.get(label)
  const row = rowOf(label)
  if (!panel || !row) return true
  panel.showPopover()
  // Its first row stands level with this one: the panel is higher by what it has above the row.
  const above = panel.clientTop + (panel.querySelector<HTMLElement>('.ui-menu__item')?.offsetTop ?? 0)
  leave = follow(() => {
    if (!row.isConnected) return null
    const { left, top, width, height } = row.getBoundingClientRect()
    return { left, top: top - above, width, height, within: row }
  }, panel, () => ({ placement: 'end', gap: 2 }), () => closeBehind())
  if (['end', 'start'].includes(panel.dataset['placement']!)) return true
  leave()
  panel.hidePopover()
  return false
}

function closeBehind(): void {
  clearTimeout(soon)
  if (opened.value === undefined) return
  leave()
  const panel = panels.get(opened.value)
  if (panel?.matches(':popover-open')) panel.hidePopover()
  opened.value = undefined
}

watch(flat, (items) => {
  if (!items.some((item) => item.label === opened.value && item.items && !item.disabled)) closeBehind()
})

async function goBack(): Promise<void> {
  const from = opened.value
  closeBehind()
  if (inPlace.value) await nextTick()
  endInRow()
  if (from) rowOf(from)?.focus({ preventScroll: true })
}

function press(item: MenuItem, single: boolean, event: MouseEvent): void {
  if (item.disabled) return event.preventDefault()
  if (item.items) return void openBehind(item.label, event.detail === 0)
  emit('choose', item, item.checked !== undefined && !single)
}

// ---- the pointer: the row under it has the focus, so there is only one mark

let soon: ReturnType<typeof setTimeout> | undefined
let from: Point = { x: 0, y: 0 }
/** A pointer that rests for this long on a row means it, in ms. */
const rest = 120

/** The mark is the pointer's: it goes with it. One that a key has set stays when the pointer happens to leave. */
let pointed = false
/** By pointer the menu has the focus while no entry is marked: nobody looks for a ring then. */
const unringed = ref(false)
function holdFocus(): void {
  unringed.value = true
  root.value?.focus({ preventScroll: true })
}

function onMove(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  const row = (event.target as Element).closest<HTMLElement>('.ui-menu__item, .ui-menu__back')
  if (!row) return
  const now = { x: event.clientX, y: event.clientY }
  const behind = opened.value === undefined ? undefined : panels.get(opened.value)
  if (behind && row !== rowOf(opened.value!) && towards(from, now, behind.getBoundingClientRect())) {
    clearTimeout(soon)
    soon = setTimeout(() => mark(row), rest)
    return
  }
  from = now
  mark(row)
}

function mark(row: HTMLElement): void {
  pointed = true
  if (document.activeElement !== row) row.focus({ preventScroll: true })
  const item = itemOf(row)
  if (item?.label === opened.value) return
  if (opened.value !== undefined) closeBehind()
  clearTimeout(soon)
  // What takes the place of the list comes by a press only: a pointer on its way to a lower row would lose that.
  if (item?.items && !item.disabled && !takesPlace()) soon = setTimeout(() => void openBehind(item.label, false, true), rest)
}

function onLeave(event: PointerEvent): void {
  if (event.pointerType === 'touch') return
  clearTimeout(soon)
  const next = event.relatedTarget as Node | null
  // On the way into the menu behind it, or out of the window, the mark stays.
  if (pointed && next && opened.value === undefined) holdFocus()
}

// ---- keys

let typed = ''
let typing: ReturnType<typeof setTimeout> | undefined

function key(event: KeyboardEvent): void {
  pointed = unringed.value = false
  // The keys lead now: what a resting pointer was about to open stays shut.
  clearTimeout(soon)
  // A key that is held presses once: the list it opened would take the next press.
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) return event.preventDefault()
  const behind = opened.value === undefined ? undefined : levels.get(opened.value)
  const rtl = root.value !== null && getComputedStyle(root.value).direction === 'rtl'
  if (behind && (inPlace.value || behind.holds())) {
    if (event.key !== (rtl ? 'ArrowRight' : 'ArrowLeft') && event.key !== 'Escape') return behind.key(event)
    event.preventDefault()
    return void goBack()
  }
  const all = rows()
  const at = all.indexOf(document.activeElement as HTMLElement)
  const go = (index: number): void => {
    event.preventDefault()
    closeBehind()
    all[(index + all.length) % all.length]?.focus()
  }
  const item = at < 0 ? undefined : itemOf(all[at]!)
  if (event.key === 'ArrowDown') go(at + 1)
  else if (event.key === 'ArrowUp') go(at < 0 ? -1 : at - 1)
  else if (event.key === 'Home') go(0)
  else if (event.key === 'End') go(-1)
  else if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
    if (!item?.items || item.disabled) return
    event.preventDefault()
    void openBehind(item.label, true)
  } else if (event.key === ' ' && typed === '') {
    // A link does with the space bar what a button does.
    if (!(document.activeElement instanceof HTMLAnchorElement)) return
    event.preventDefault()
    document.activeElement.click()
  } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault()
    // A key that stands at an entry does what it says, unless the person turned such keys off. A chord is the page's, here as elsewhere, and Shift with a letter another key.
    const meant = typed === '' && !(event.shiftKey && /^[a-z]$/i.test(event.key)) ? flat.value.find(({ keys, items, disabled }) => keys === event.key.toLowerCase() && worksNow(keys) && !items && !disabled) : undefined
    if (meant) return rowOf(meant.label)?.click()
    clearTimeout(typing)
    typing = setTimeout(() => (typed = ''), 500)
    typed += event.key
    const lead = props.back ? 1 : 0
    const found = typedEntry(flat.value.map(({ label }) => label), typed, at - lead)
    if (found < 0) return
    closeBehind()
    all[found + lead]?.focus()
  }
}

function enter(where?: 'first' | 'last'): void {
  pointed = false
  endInRow()
  const all = rows()
  // A list to choose one from starts at the one that is chosen.
  const [only, more] = sections.value
  const nth = only?.single && !more ? only.items.findIndex(({ checked }) => checked) : -1
  const chosen = nth < 0 ? undefined : all[nth + (props.back ? 1 : 0)]
  if (where === undefined) holdFocus()
  const target = where === 'last' ? all.at(-1) : chosen ?? all[props.back ? 1 : 0]
  if (chosen) show(chosen)
  if (where !== undefined) target?.focus({ preventScroll: target === chosen })
}
const scroller = (): HTMLElement | null | undefined => root.value?.closest<HTMLElement>('.ui-fade-y')
/** Where a row begins in the box that scrolls. Not by its rect: the panel is scaled while it opens. */
const topOf = (row: HTMLElement, box: HTMLElement): number => row.offsetTop - (row.offsetParent === box ? 0 : box.offsetTop)
/** A long list ends in a row, two thirds down, where its text is seen in the fade: at the end of one it would look complete. */
function endInRow(): void {
  const box = scroller()
  if (!box) return
  box.style.maxHeight = ''
  if (box.scrollHeight <= box.clientHeight) return
  const ends = rows().map((row) => topOf(row, box) + row.offsetHeight * 0.65).filter((end) => end <= box.clientHeight)
  if (ends.length > 0) box.style.maxHeight = `${ends.at(-1)}px`
}
/** The chosen one of a long list with what stands before and after it; the head stays where it is seen from there, too. Above it ends in a row, too. */
function show(row: HTMLElement): void {
  const box = scroller()
  if (!box) return
  const [top, height, room] = [topOf(row, box), row.offsetHeight, box.clientHeight]
  box.scrollTop = top + height <= room - height / 2 ? 0 : top - height * (Math.floor((room / height - 2) / 2) + 0.5)
}
/** Before it opens: its first level, whatever it showed last. A promise when there is something to wait for. */
function reset(): Promise<void> | undefined {
  typed = ''
  if (opened.value === undefined) return undefined
  closeBehind()
  return nextTick()
}
/** The menu closed. What stood beside it goes too, what stood in its place stays while the panel fades. */
function closed(): void {
  clearTimeout(soon)
  if (!inPlace.value) closeBehind()
}
onBeforeUnmount(() => {
  clearTimeout(soon)
  clearTimeout(typing)
  leave()
})

defineExpose({ enter, key, holds: () => root.value?.contains(document.activeElement) ?? false, reset, closed })
</script>

<template>
  <div ref="root" class="ui-menu__level" tabindex="-1" :data-unringed="unringed || undefined" :style="inPlace && opened !== undefined ? { minWidth: `${width}px` } : undefined">
    <div v-show="!(inPlace && opened !== undefined)" ref="list" class="ui-menu__list" @pointermove="onMove" @pointerleave="onLeave">
      <button v-if="back" type="button" role="menuitem" tabindex="-1" class="ui-menu__back" :aria-label="`${t('ui.back')}: ${back}`" @click="emit('back')"><Icon name="chevron-left" size="sm" />{{ back }}</button>
      <template v-for="({ heading, single, items }, nth) in sections" :key="nth">
        <div v-if="nth > 0 || back" role="separator" class="ui-menu__line" />
        <div :role="heading ? 'group' : 'none'" :aria-label="heading">
          <div v-if="heading" class="ui-menu__heading" aria-hidden="true">{{ heading }}</div>
          <MenuRow v-for="(item, index) in items" :key="keyOf(items, index)" :item="item" :single="single" :signs="signs" :expanded="opened === item.label" @click="press(item, single, $event)" />
        </div>
      </template>
    </div>
    <template v-for="item in flat.filter(({ items }) => items)" :key="item.label">
      <MenuList
        v-if="inPlace && opened === item.label"
        :ref="(level) => { if (level) levels.set(item.label, level as unknown as Level) }"
        class="ui-turn"
        data-turn="next"
        :entries="item.items!"
        :back="item.label"
        @choose="(chosen, stays) => emit('choose', chosen, stays)"
        @back="goBack"
      />
      <div v-if="!inPlace" :ref="(panel) => { if (panel) panels.set(item.label, panel as HTMLElement); else panels.delete(item.label) }" popover="manual" role="menu" :aria-label="item.label" class="ui-menu__beside ui-panel">
        <div class="ui-menu__scroll ui-fade-y">
          <MenuList
            :ref="(level) => { if (level) levels.set(item.label, level as unknown as Level) }"
            :entries="item.items!"
            @choose="(chosen, stays) => emit('choose', chosen, stays)"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* A list that comes from the side is not seen beside the menu. */
.ui-menu__level { overflow-x: clip; }
/* The entry that had the focus is gone: the menu has it, and the arrows begin at its first one. */
.ui-menu__level:focus-visible { outline-offset: -2px; }
.ui-menu__level[data-unringed]:focus-visible { outline: none; }
/* With large text 12rem are more than a phone has. */
.ui-menu__list { min-width: min(12rem, 100vw - 2 * var(--ui-space-3)); max-width: 22rem; padding: var(--ui-space-1); }

.ui-menu__heading { padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); }
/* A border, because forced colours draw it. */
.ui-menu__line { margin: var(--ui-space-1) calc(var(--ui-space-1) * -1); border-block-end: var(--ui-border-width) solid var(--ui-raised-line); }

.ui-menu__back {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  width: 100%;
  min-height: var(--ui-menu-h);
  padding: var(--ui-space-1) var(--ui-space-2);
  border: 0;
  border-radius: max(0px, calc(var(--ui-radius-card) - var(--ui-border-width) - var(--ui-space-1)));
  background: none;
  font-family: var(--ui-font-menu);
  font-size: var(--ui-menu-text);
  font-weight: var(--ui-weight-medium);
  text-align: start;
}
.ui-menu__back:is(:focus, :active) { background: color-mix(in srgb, var(--ui-ink) 7%, transparent); }
.ui-menu__back:focus-visible { outline-offset: -2px; }

/* The menu beside an entry: a panel like the one it hangs on. */
.ui-menu__beside {
  inset: auto;
  z-index: var(--ui-z-overlay);
  flex-direction: column;
  width: max-content;
  max-width: calc(100% - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  overflow: clip;
  background: var(--ui-raised);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
}
.ui-menu__beside:popover-open { display: flex; }
.ui-menu__scroll { flex: 0 1 auto; min-height: 0; max-height: var(--ui-popover-h, none); overflow: auto; overscroll-behavior: contain; }
</style>
