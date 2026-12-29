<script setup lang="ts">
// Tabs: a tab list or, when the items carry `to`, a nav of router links (the counted views of a
// list). modelValue names the active tab in both forms. The tab list uses a roving tabindex: arrows,
// Home and End move focus and select at once (automatic activation). What a tab shows belongs to the
// page, in a TabPanel; useTab in tabs.ts keeps the tab in the address. A strip wider than its box
// scrolls, fades where it goes on and, for a mouse, has a menu of all tabs at its end.
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import { useKeptFocus } from '../focus'
import { formatNumber } from '../format'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import Menu from '../Menu/Menu.vue'
import { tabId } from './tabs'

export interface TabItem {
  value: string
  label: string
  icon?: IconName | undefined
  count?: number | undefined
  /** A dot behind the label, and what it means: "unsaved changes". */
  mark?: string | undefined
  to?: RouteLocationRaw | undefined
  disabled?: boolean | undefined
}

const props = withDefaults(defineProps<{
  items: readonly TabItem[]
  modelValue?: string | undefined
  size?: 'sm' | 'md' | undefined
  /** Accessible name of the tab list or nav, needed when a page has more than one. */
  label?: string | undefined
  /** Ties the tabs to the `TabPanel` with the same name in `tabs`. */
  id?: string | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t, locale } = useI18n()

const routed = computed(() => props.items.every(item => item.to !== undefined))
const isActive = (item: TabItem): boolean => item.value === props.modelValue
// The one tab reachable by Tab: the active one, else the first enabled one.
const tabbable = computed(() => (props.items.find(item => isActive(item) && !item.disabled) ?? props.items.find(item => !item.disabled))?.value)

const all = computed(() => [{
  single: true,
  items: props.items.map(({ value, label, icon, count, mark, to, disabled }) => ({ label, icon, hint: mark, detail: count, disabled, to, checked: value === props.modelValue, run: to ? undefined : () => emit('update:modelValue', value) })),
}])

// A strip wider than its box scrolls sideways: the active tab is scrolled into it with a piece of its
// neighbour, so that one sees where it goes on; the page never moves. A new active tab is always
// placed; a change of the items (counts arrive later and widen the tabs) or of the strip's size (a
// rotation) places it again unless the user has scrolled the strip since the active tab last changed:
// a wheel, a swipe, a press on the strip itself, or the arrow, Home and End keys in a nav of links
// (in a tab list they change the tab).
const row = useTemplateRef<HTMLElement>('row')
const strip = useTemplateRef<HTMLElement>('strip')
/** Of the next tab that much stays in sight beside the active one, in rem: more than the fade takes. */
const neighbour = 3
let moved = false
const touched = (): void => { moved = true }
const activeTab = () => strip.value?.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"]')
/** The tab that has the focus, if one has. */
function heldTab(): HTMLElement | undefined {
  const tab = document.activeElement?.closest<HTMLElement>('.ui-tabs__tab')
  return tab && strip.value?.contains(tab) ? tab : undefined
}
function reveal(smooth: boolean, tab = activeTab()): void {
  const box = strip.value
  if (!box || !tab || box.scrollWidth <= box.clientWidth) return
  const outer = box.getBoundingClientRect()
  const inner = tab.getBoundingClientRect()
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const edge = Math.max(0, Math.min(neighbour * rem, (outer.width - inner.width) / 2))
  box.toggleAttribute('data-smooth', smooth)
  // A name longer than the strip is read from its start.
  if (inner.width > outer.width) box.scrollLeft += getComputedStyle(box).direction === 'rtl' ? inner.right - outer.right : inner.left - outer.left
  else if (inner.left - edge < outer.left) box.scrollLeft -= outer.left - inner.left + edge
  else if (inner.right + edge > outer.right) box.scrollLeft += inner.right + edge - outer.right
}

// Measured against the whole row, so that the menu, which takes some of it, does not decide about itself.
const overflows = ref(false)
/** More than half as many tabs again as there is room for, or a strip that ends between two of them: a finger has the menu, too.
    A swipe would find them, but nothing says how many there are, or that it goes on at all. */
const far = ref(false)
/** Under each other instead of side by side (`--ui-tabs-flow`): then nothing scrolls, and the keys go up and down. */
const column = ref(false)
const isColumn = (element: HTMLElement): boolean => getComputedStyle(element).flexDirection === 'column'
/** Does the edge of a strip that nobody has scrolled run through a word? Its first letters do not count, they stand under the fade. */
function cutsAWord(box: HTMLElement, edge: number): boolean {
  const right = getComputedStyle(box).direction === 'rtl'
  const startOf = (tab: HTMLElement): number => (right ? -tab.offsetLeft - tab.offsetWidth : tab.offsetLeft)
  const tabs = [...box.querySelectorAll<HTMLElement>('.ui-tabs__tab')]
  return tabs.some((tab) => {
    const from = startOf(tab) - startOf(tabs[0]!)
    const around = parseFloat(getComputedStyle(tab).paddingInlineStart) || 0
    return from + around + 24 < edge && from + tab.offsetWidth - around > edge
  })
}
function measure(): void {
  column.value = !!strip.value && isColumn(strip.value)
  if (!strip.value || !row.value || column.value) return void (overflows.value = false)
  // The strip hangs out of the row at its start.
  const out = -parseFloat(getComputedStyle(strip.value).marginInlineStart) || 0
  overflows.value = strip.value.scrollWidth > row.value.clientWidth + out + 1
  far.value = strip.value.scrollWidth > 1.5 * row.value.clientWidth || !cutsAWord(strip.value, row.value.clientWidth + out)
}

// The mark under the words of the active tab is one line, placed by measure so it can slide from tab to tab (D119).
// It slides for a new active tab only; new counts, another size and the first render place it at once.
const mark = shallowRef<{ x: number; w: number; slide: boolean }>()
let observer: ResizeObserver | undefined
let observed: HTMLElement | undefined
/** The tab it stands under. Links in the address bring a new active tab and new items in one go, in either order. */
let under: string | undefined
function point(): void {
  const slide = under !== props.modelValue
  under = props.modelValue
  const active = activeTab() ?? undefined
  if (active !== observed) {
    if (observed) observer?.unobserve(observed)
    if (active) observer?.observe(active)
    observed = active
  }
  // No active tab, or a strip that is not shown yet (a closed panel): no mark to slide from.
  if (!active || active.offsetWidth === 0) { mark.value = undefined; return }
  const before = mark.value
  const around = parseFloat(getComputedStyle(active).paddingInlineStart) || 0
  const now = { x: active.offsetLeft + around, w: active.offsetWidth - 2 * around }
  // The same place again (the observer's first notice) leaves a running slide alone.
  if (before && before.x === now.x && before.w === now.w) return
  mark.value = { ...now, slide: slide && !keyed && before !== undefined }
}
const markStyle = computed(() => mark.value && { '--ui-tabs-x': `${mark.value.x}px`, '--ui-tabs-w': `${mark.value.w}px` })

// What has the focus stays in sight, else the active one.
const follow = (): void => { measure(); point(); if (!moved) reveal(false, heldTab() ?? activeTab()) }
/** By key the strip jumps, and the mark with it: a focus on its way in is seen nowhere. */
let keyed = false
watch(() => props.modelValue, () => {
  moved = false
  point()
  reveal(!keyed)
  keyed = false
  // Another one than was pressed, because a guard took the choice back or the page made one: the arrows go on from there.
  const active = activeTab()
  if (!routed.value && active && heldTab() && heldTab() !== active) active.focus({ preventScroll: true })
}, { flush: 'post' })
// The menu came or went, and the strip with it.
watch(overflows, () => { if (!moved) reveal(false) }, { flush: 'post' })
watch(() => props.items, follow, { flush: 'post', deep: true })
watch(strip, (element, _, onCleanup) => {
  if (!element) return
  if (typeof ResizeObserver !== 'undefined') { // no observer where the platform has none
    observer = new ResizeObserver(follow)
    observer.observe(element)
    onCleanup(() => { observer?.disconnect(); observer = observed = undefined })
  }
  measure()
  point()
  reveal(false)
}, { flush: 'post' })

// A tab that goes or is shut while it has the focus gives it to the active one, else to the first that can be used.
useKeptFocus(strip, () => [activeTab(), ...strip.value?.querySelectorAll<HTMLElement>('.ui-tabs__tab') ?? []].find((tab) => tab && !tab.matches(':disabled, [aria-disabled]')))

function onKeydown(event: KeyboardEvent) {
  // With Alt or Cmd the arrows are the browser's: back and forth.
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const tabs = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')]
  const index = tabs.indexOf(event.target as HTMLButtonElement)
  const right = getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl' ? -1 : 1
  const steps = isColumn(event.currentTarget as HTMLElement) ? { ArrowUp: index - 1, ArrowDown: index + 1 } : { ArrowLeft: index - right, ArrowRight: index + right }
  const moves: Record<string, number> = { ...steps, Home: 0, End: tabs.length - 1 }
  const next = moves[event.key]
  if (index < 0 || next === undefined) return
  event.preventDefault()
  const tab = tabs[(next + tabs.length) % tabs.length]!
  // Side by side it is scrolled by `reveal`, with its neighbour; under each other by the page.
  tab.focus({ preventScroll: !isColumn(event.currentTarget as HTMLElement) })
  keyed = true
  tab.click()
  // The page did not take it, or not yet: the focus is seen all the same.
  void nextTick(() => {
    keyed = false
    if (heldTab() === tab && activeTab() !== tab) reveal(false, tab)
  })
}
</script>

<template>
  <div ref="row" class="ui-tabs-row" :data-size="size">
    <nav v-if="routed" :id="id" ref="strip" class="ui-tabs ui-fade-x" :data-slide="mark?.slide || undefined" :style="markStyle" :aria-label="label" @wheel.passive="touched" @touchmove.passive="touched"
      @pointerdown.self="touched" @keydown.left="touched" @keydown.right="touched" @keydown.home="touched" @keydown.end="touched">
      <RouterLink v-for="item in items" :key="item.value" v-slot="{ href, navigate }" :to="item.to!" custom>
        <a
          class="ui-tabs__tab"
          :href="item.disabled ? undefined : href"
          :aria-current="isActive(item) ? 'page' : undefined"
          :aria-disabled="item.disabled || undefined"
          @click="!item.disabled && navigate($event)"
        >
          <Icon v-if="item.icon" :name="item.icon" size="sm" class="ui-tabs__icon" />
          <span class="ui-tabs__words">{{ item.label }}<span v-if="item.count !== undefined" class="ui-tabs__count">{{ ` ${formatNumber(item.count, locale)}` }}</span><span v-if="item.mark" class="ui-tabs__mark"><span class="ui-visually-hidden">{{ ` ${item.mark}` }}</span></span></span>
        </a>
      </RouterLink>
    </nav>
    <div v-else :id="id" ref="strip" class="ui-tabs ui-fade-x" :data-slide="mark?.slide || undefined" :style="markStyle" role="tablist" :aria-orientation="column ? 'vertical' : undefined" :aria-label="label" @wheel.passive="touched" @touchmove.passive="touched"
      @pointerdown.self="touched" @keydown="onKeydown">
      <button
        v-for="item in items"
        :id="id && tabId(id, item.value)"
        :key="item.value"
        type="button"
        role="tab"
        class="ui-tabs__tab"
        :aria-selected="isActive(item)"
        :aria-controls="id && isActive(item) ? `${id}-panel` : undefined"
        :tabindex="item.value === tabbable ? 0 : -1"
        :disabled="item.disabled"
        @click="emit('update:modelValue', item.value)"
      >
        <Icon v-if="item.icon" :name="item.icon" size="sm" class="ui-tabs__icon" />
        <span class="ui-tabs__words">{{ item.label }}<span v-if="item.count !== undefined" class="ui-tabs__count">{{ ` ${formatNumber(item.count, locale)}` }}</span><span v-if="item.mark" class="ui-tabs__mark"><span class="ui-visually-hidden">{{ ` ${item.mark}` }}</span></span></span>
      </button>
    </div>
    <div v-if="overflows" class="ui-tabs__all" :data-far="far || undefined">
      <Menu :items="all" :label="t('ui.allTabs')">
        <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" variant="ghost" size="sm" :label="t('ui.allTabs')" @click="toggle"><template #icon><Icon name="chevron-down" /></template></Button></template>
      </Menu>
    </div>
  </div>
</template>

<style scoped>
/* The line under all of it stands still while the strip scrolls and fades above it. */
.ui-tabs-row {
  /* The mark: thicker than the line it stands on, in a look with strong lines too, or none beside a plate. */
  --_mark: var(--ui-tab-line);
  /* What a tab has around its words, for the pointer and its ground. */
  --_around: var(--ui-tab-p);
  /* The ground of the current one ends where the tab ends, also in a small row. */
  --_reach: min(var(--ui-tab-reach), var(--_around));
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  box-shadow: inset 0 calc(-1 * var(--ui-tab-rule)) 0 var(--ui-border);
}
.ui-tabs-row[data-size="sm"] { --_around: var(--ui-space-2); }
@media (forced-colors: active) { .ui-tabs-row { --_mark: max(2px, var(--ui-tab-line)); --ui-tab-radius: 0px; border-block-end: var(--ui-border-width) solid; } }
.ui-tabs {
  position: relative;
  isolation: isolate;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  gap: var(--ui-space-1);
  /* The words start on the edge of the text above and below, and what is around them hangs out. */
  margin-inline-start: calc(-1 * var(--ui-tab-hang) * var(--_around));
  overflow-x: auto;
  /* The fade says that it goes on, and a finger, a wheel, the keys or the menu take one there. */
  scrollbar-width: none;
}
.ui-tabs[data-smooth] { scroll-behavior: smooth; }
.ui-tabs__tab {
  position: relative;
  isolation: isolate;
  /* Never narrower than its label: the strip scrolls instead. */
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-height: var(--ui-control-h);
  padding: 0 var(--_around) var(--_mark);
  background: none;
  border: 0;
  color: var(--ui-muted);
  font-family: var(--ui-font-control);
  font-size: var(--ui-text-control);
  font-weight: var(--ui-weight-control);
  text-decoration: none;
  white-space: nowrap;
  transition: color var(--ui-duration-fast) var(--ui-ease);
}
.ui-tabs-row[data-size="sm"] .ui-tabs__tab { min-height: var(--ui-control-h-sm); }
/* The strip scrolls sideways, which clips a ring outside. It is drawn on the ground of the tab, above the line, so that one
   sees both: where the focus is, and which one is the active tab. */
.ui-tabs__tab:focus-visible { outline: none; }
.ui-tabs__tab:focus-visible::before { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
/* A figure beside its word, on one line with it; two boxes, so that it keeps its distance in either direction. */
.ui-tabs__words { display: inline-flex; align-items: baseline; gap: 0.4375rem; }
.ui-tabs__mark { align-self: center; width: 0.375rem; height: 0.375rem; border: 0.1875rem solid currentColor; border-radius: var(--ui-radius-pill); }
.ui-tabs__count { font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }

/* What the pointer is over, apart from the line below. */
.ui-tabs__tab::before { content: ""; position: absolute; z-index: -1; inset: var(--ui-space-1) 0 calc(var(--ui-space-1) + var(--_mark)); border-radius: max(var(--ui-radius-sm), var(--ui-tab-radius)); transition: background-color var(--ui-duration-fast) var(--ui-ease); }

/* A short label ("All") alone is narrower than the touch floor. */
@media (pointer: coarse) { .ui-tabs__tab { min-width: var(--ui-touch-min); justify-content: center; } }
@media (hover: hover) {
  .ui-tabs__tab:hover:not(:disabled, [aria-disabled], [aria-selected="true"], [aria-current="page"]) { color: var(--ui-ink); }
  .ui-tabs__tab:hover:not(:disabled, [aria-disabled], [aria-selected="true"], [aria-current="page"])::before { background: var(--ui-tab-hover); }
}
/* Pressed, in the first frame: the ground, and the words give way, never the box. A finger brings no hover before it that darkens them. */
.ui-tabs__tab:active:not(:disabled, [aria-disabled]) { background: none; }
.ui-tabs__tab:active:not(:disabled, [aria-disabled], [aria-selected="true"], [aria-current="page"]) { color: var(--ui-ink); }
.ui-tabs__tab:active:not(:disabled, [aria-disabled], [aria-selected="true"], [aria-current="page"])::before { background: var(--ui-surface-3); transition: none; }
.ui-tabs__tab:active:not(:disabled, [aria-disabled]) > * { translate: 0 calc(var(--ui-moves) * 1px); }
.ui-tabs__tab[aria-selected="true"],
.ui-tabs__tab[aria-current="page"] { color: var(--ui-on-tab); }
/* The ring lies on its plate, which may have the colour of the ring: there it is drawn in the ink of the plate, as in
   the navigation. */
.ui-tabs__tab:is([aria-selected="true"], [aria-current="page"]):focus-visible::before { outline-color: var(--ui-on-tab); }
:is(.ui-tabs__tab[aria-selected="true"], .ui-tabs__tab[aria-current="page"]) .ui-tabs__count { color: var(--ui-on-tab-count); }
.ui-tabs__tab:disabled,
.ui-tabs__tab[aria-disabled] { color: var(--ui-disabled-ink); cursor: not-allowed; }

@media print { .ui-tabs-row { border-block-end: var(--ui-tab-rule) solid var(--ui-border); box-shadow: none; } .ui-tabs { overflow: visible; animation: none; mask: none; } }

/* The mark, a line or a plate as high as the ground of a tab. `left` and not a logical side, because offsetLeft counts from the left in both writing
   directions; a border and not a background, because forced colours draw it. */
.ui-tabs::after {
  content: "";
  position: absolute;
  z-index: -1;
  inset-block: var(--ui-tab-inset);
  left: calc(-1 * var(--_reach));
  /* Without a current tab there is nothing, whatever the reach. */
  width: calc(var(--ui-tabs-w, -2 * var(--_reach)) + 2 * var(--_reach));
  translate: var(--ui-tabs-x, 0) 0;
  background: var(--ui-tab-ground);
  border-block-end: var(--_mark) solid var(--ui-accent);
  border-radius: var(--ui-tab-radius);
  box-shadow: var(--ui-tab-shadow);
  pointer-events: none;
}
.ui-tabs[data-slide]::after { transition: translate var(--ui-duration-move) var(--ui-ease), width var(--ui-duration-move) var(--ui-ease); }

/* ---- under each other (--ui-tabs-flow: column), as PageHeader sets the views of a page in its margin: each
   figure at the end of its line, with a leader of dots to it as in a table of contents ---- */
@container style(--ui-tabs-flow: column) {
  .ui-tabs-row { box-shadow: none; }
  .ui-tabs { flex-direction: column; gap: 0; margin-inline-end: calc(-1 * var(--_around)); overflow: visible; animation: none; mask: none; }
  .ui-tabs::after { display: none; }
  .ui-tabs-row .ui-tabs__tab { justify-content: start; min-height: max(var(--ui-control-h-sm), 2.125rem); padding-block: 0; white-space: normal; }
  .ui-tabs__tab::before { inset-block: 0; border-radius: var(--ui-radius-control); }
  .ui-tabs__tab:is([aria-selected="true"], [aria-current="page"]) { color: var(--ui-accent); }
  /* Its own line: a heavier word moves nobody. */
  .ui-tabs__tab:is([aria-selected="true"], [aria-current="page"]) > .ui-tabs__words { font-weight: 700; }
  .ui-tabs__words, .ui-tabs__count { flex: 1; }
  .ui-tabs__tab:is([aria-selected="true"], [aria-current="page"]) .ui-tabs__count { font-weight: inherit; }
  .ui-tabs__count { display: flex; align-items: baseline; gap: inherit; font-size: inherit; }
  .ui-tabs__count::before { content: ""; flex: 1; border-block-end: 1px dotted color-mix(in srgb, currentColor 55%, transparent); }
  .ui-tabs__all { display: none; }
  @media (forced-colors: active) {
    .ui-tabs-row { border: 0; }
    .ui-tabs__tab:is([aria-selected="true"], [aria-current="page"])::before { border: 2px solid; }
  }
}

/* A mouse has no way along the strip but this. A finger pushes it, and needs the menu only where that takes several pushes. */
.ui-tabs__all { flex: none; display: flex; }
@media (pointer: coarse) { .ui-tabs__all:not([data-far]) { display: none; } }
</style>
