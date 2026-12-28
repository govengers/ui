<script setup lang="ts">
// Tabs: a tab list or, when the items carry `to`, a nav of router links (counted list tabs).
// modelValue names the active tab in both forms. The tab list uses a roving tabindex: arrows,
// Home and End move focus and select at once (automatic activation). Panels belong to the page.
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Badge from '../Badge/Badge.vue'

export interface TabItem {
  value: string
  label: string
  count?: number
  to?: RouteLocationRaw
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  items: TabItem[]
  modelValue?: string | undefined
  size?: 'sm' | 'md' | undefined
  /** Accessible name of the tab list or nav, needed when a page has more than one. */
  label?: string | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const routed = computed(() => props.items.every(item => item.to !== undefined))
// The one tab reachable by Tab: the active one, else the first enabled one.
const tabbable = computed(() => props.items.find(item => item.value === props.modelValue && !item.disabled)?.value
  ?? props.items.find(item => !item.disabled)?.value)

// A strip wider than its box scrolls sideways: the active tab is scrolled into it, the page never
// moves. A new active tab is always placed; a change of the items (counts arrive later and widen the
// tabs) or of the strip's size (a rotation) places it again unless the user has scrolled the strip
// since the active tab last changed: a wheel, a swipe, a press on the strip itself (its scrollbar),
// or the arrow, Home and End keys in a nav of links (in a tab list they change the tab).
const strip = useTemplateRef<HTMLElement>('strip')
let moved = false
const touched = (): void => { moved = true }
const activeTab = () => strip.value?.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"]')
function reveal(): void {
  const box = strip.value
  const active = activeTab()
  if (!box || !active || box.scrollWidth <= box.clientWidth) return
  const outer = box.getBoundingClientRect()
  const inner = active.getBoundingClientRect()
  if (inner.left < outer.left) box.scrollLeft -= outer.left - inner.left
  else if (inner.right > outer.right) box.scrollLeft += inner.right - outer.right
}

// The mark under the active tab is one line, placed by measure so it can slide from tab to tab (D119).
// It slides for a new active tab only; new counts, another size and the first render place it at once.
const mark = shallowRef<{ x: number; w: number; slide: boolean }>()
let observer: ResizeObserver | undefined
let observed: HTMLElement | undefined
function point(slide: boolean): void {
  const active = activeTab() ?? undefined
  if (active !== observed) {
    if (observed) observer?.unobserve(observed)
    if (active) observer?.observe(active)
    observed = active
  }
  // No active tab, or a strip that is not shown yet (a closed panel): no mark to slide from.
  if (!active || active.offsetWidth === 0) { mark.value = undefined; return }
  const before = mark.value
  const now = { x: active.offsetLeft, w: active.offsetWidth }
  // The same place again (the observer's first notice) leaves a running slide alone.
  if (before && before.x === now.x && before.w === now.w) return
  mark.value = { ...now, slide: slide && before !== undefined }
}
const markStyle = computed(() => mark.value && { '--ui-tabs-x': `${mark.value.x}px`, '--ui-tabs-w': `${mark.value.w}px` })

const follow = (): void => { point(false); if (!moved) reveal() }
watch(() => props.modelValue, () => { moved = false; point(true); reveal() }, { flush: 'post' })
watch(() => props.items, follow, { flush: 'post', deep: true })
watch(strip, (element, _, onCleanup) => {
  if (!element) return
  if (typeof ResizeObserver !== 'undefined') { // no observer where the platform has none
    observer = new ResizeObserver(follow)
    observer.observe(element)
    onCleanup(() => { observer?.disconnect(); observer = observed = undefined })
  }
  point(false)
  reveal()
}, { flush: 'post' })

function onKeydown(event: KeyboardEvent) {
  const tabs = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')]
  const index = tabs.indexOf(event.target as HTMLButtonElement)
  const moves: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 }
  const next = moves[event.key]
  if (index < 0 || next === undefined) return
  event.preventDefault()
  const tab = tabs[(next + tabs.length) % tabs.length]!
  tab.focus()
  tab.click()
}
</script>

<template>
  <nav v-if="routed" ref="strip" class="ui-tabs" :data-size="size" :data-slide="mark?.slide || undefined" :style="markStyle" :aria-label="label" @wheel.passive="touched" @touchmove.passive="touched"
    @pointerdown.self="touched" @keydown.left="touched" @keydown.right="touched" @keydown.home="touched" @keydown.end="touched">
    <RouterLink v-for="item in items" :key="item.value" v-slot="{ href, navigate }" :to="item.to!" custom>
      <a
        class="ui-tabs__tab"
        :href="item.disabled ? undefined : href"
        :aria-current="item.value === modelValue ? 'page' : undefined"
        :aria-disabled="item.disabled || undefined"
        @click="!item.disabled && navigate($event)"
      >
        {{ item.label }}
        <Badge v-if="item.count !== undefined" size="sm" pill :variant="item.value === modelValue ? 'accent' : 'neutral'">{{ item.count }}</Badge>
      </a>
    </RouterLink>
  </nav>
  <div v-else ref="strip" class="ui-tabs" :data-size="size" :data-slide="mark?.slide || undefined" :style="markStyle" role="tablist" :aria-label="label" @wheel.passive="touched" @touchmove.passive="touched"
    @pointerdown.self="touched" @keydown="onKeydown">
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      role="tab"
      class="ui-tabs__tab"
      :aria-selected="item.value === modelValue"
      :tabindex="item.value === tabbable ? 0 : -1"
      :disabled="item.disabled"
      @click="emit('update:modelValue', item.value)"
    >
      {{ item.label }}
      <Badge v-if="item.count !== undefined" size="sm" pill :variant="item.value === modelValue ? 'accent' : 'neutral'">{{ item.count }}</Badge>
    </button>
  </div>
</template>

<style scoped>
.ui-tabs {
  position: relative;
  display: flex;
  gap: var(--ui-space-1);
  overflow-x: auto;
  box-shadow: inset 0 calc(-1 * var(--ui-border-width)) 0 var(--ui-border);
}
.ui-tabs__tab {
  /* Never narrower than its label: the strip scrolls instead. */
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-height: var(--ui-control-h);
  padding: 0 var(--ui-space-3) 2px; /* the mark's room */
  background: none;
  border: 0;
  color: var(--ui-muted);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
  text-decoration: none;
  white-space: nowrap;
  transition: color var(--ui-duration-fast) var(--ui-ease);
}
.ui-tabs[data-size="sm"] .ui-tabs__tab { min-height: var(--ui-control-h-sm); padding: 0 var(--ui-space-2) 2px; font-size: var(--ui-text-xs); }
/* The list scrolls sideways, which clips an outside ring; draw it inside. */
.ui-tabs__tab:focus-visible { outline-offset: -0.125rem; }

/* A short label ("All") alone is narrower than the touch floor. */
@media (pointer: coarse) { .ui-tabs__tab { min-width: var(--ui-touch-min); justify-content: center; } }
@media (hover: hover) {
  .ui-tabs__tab:hover:not(:disabled, [aria-disabled]) { color: var(--ui-ink); }
}
.ui-tabs__tab[aria-selected="true"],
.ui-tabs__tab[aria-current="page"] { color: var(--ui-ink); }
.ui-tabs__tab:disabled,
.ui-tabs__tab[aria-disabled] { color: var(--ui-disabled-ink); cursor: not-allowed; }

/* The mark. `left` and not a logical side, because offsetLeft counts from the left in both writing
   directions; a border and not a background, because forced colours draw it. */
.ui-tabs::after {
  content: "";
  position: absolute;
  inset-block-end: 0;
  left: 0;
  width: var(--ui-tabs-w, 0);
  translate: var(--ui-tabs-x, 0) 0;
  border-block-end: 2px solid var(--ui-accent);
  pointer-events: none;
}
.ui-tabs[data-slide]::after { transition: translate var(--ui-duration-move) var(--ui-ease), width var(--ui-duration-move) var(--ui-ease); }
</style>
