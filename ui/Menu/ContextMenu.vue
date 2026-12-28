<script setup lang="ts">
// ContextMenu: the same menu, opened on the thing itself: by the right button, the menu key or Shift
// and F10, and a finger that rests on it. Only a shorter way: everything in it can also be reached by a
// button somebody can see.
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Popover from '../Popover/Popover.vue'
import type { MenuEntry, MenuItem, Point } from './menu'
import MenuList from './MenuList.vue'

defineProps<{
  items: readonly MenuEntry[]
  /** The menu's accessible name: what it is about. Default ui.actions. */
  label?: string | undefined
}>()

/** Open state; it works without it, too. */
const open = defineModel<boolean>({ default: false })

const { t } = useI18n()
const popover = ref<InstanceType<typeof Popover> | null>(null)
const list = ref<InstanceType<typeof MenuList> | null>(null)
const at = ref<Point>({ x: 0, y: 0 })
let byKey = false

const inMenu = (target: EventTarget | null): boolean => popover.value?.panel?.contains(target as Node) ?? false
const target = (): Element | null => popover.value?.panel?.previousElementSibling ?? null

function openAt(x: number, y: number): void {
  const box = target()?.getBoundingClientRect()
  if (!box) return
  popover.value?.close()
  at.value = { x: x - box.left, y: y - box.top }
  popover.value?.open()
}

/** A field keeps its own menu, with paste and spelling. */
const inField = (target: EventTarget | null): boolean => (target as Element).closest('input, textarea, select, [contenteditable]') !== null

function onContextmenu(event: MouseEvent): void {
  if (inMenu(event.target)) return event.preventDefault()
  const element = event.target as Element
  // With Shift everything has the browser's.
  if (event.defaultPrevented || event.shiftKey && !byKey || inField(element)) return
  event.preventDefault()
  cancel()
  if (!byKey) return openAt(event.clientX, event.clientY)
  const focused = (document.activeElement && target()?.contains(document.activeElement) ? document.activeElement : element).getBoundingClientRect()
  openAt(focused.left + 8, Math.min(focused.bottom, focused.top + 40))
}

// On the way down: an Escape that goes one list back is used up before Popover takes it for its own.
function onKeydown(event: KeyboardEvent): void {
  byKey = true
  if (!inMenu(event.target)) return
  if (event.key === 'Tab') popover.value?.close()
  else list.value?.key(event)
}

// Safari on a phone sends no contextmenu: there a finger that rests opens it. The lifting finger
// presses nothing.
let resting: ReturnType<typeof setTimeout> | undefined
let from: Point = { x: 0, y: 0 }
const restFor = 500

function onPointerdown(event: PointerEvent): void {
  byKey = false
  cancel()
  if (event.pointerType !== 'touch' || !event.isPrimary || inMenu(event.target) || inField(event.target)) return
  from = { x: event.clientX, y: event.clientY }
  resting = setTimeout(() => {
    if (!open.value) openAt(from.x, from.y)
    window.addEventListener('click', swallow, true)
  }, restFor)
}
/** The click of a lifted finger comes right behind it. */
function onLift(): void {
  cancel()
  setTimeout(() => window.removeEventListener('click', swallow, true), 100)
}
function onPointermove(event: PointerEvent): void {
  if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10) cancel()
}
const swallow = (event: Event): void => {
  event.preventDefault()
  event.stopPropagation()
}
const cancel = (): void => clearTimeout(resting)
onBeforeUnmount(onLift)

async function onOpen(): Promise<void> {
  const start = byKey ? 'first' : undefined
  const reset = list.value?.reset()
  if (reset) await reset
  list.value?.enter(start)
}

function choose(item: MenuItem, stays: boolean): void {
  if (!stays) popover.value?.close()
  item.run?.()
}
</script>

<template>
  <Popover
    ref="popover" v-model="open" class="ui-context-menu" role="menu" :at="at" :label="label ?? t('ui.actions')" :autofocus="false"
    @contextmenu="onContextmenu" @keydown.capture="onKeydown" @pointerdown="onPointerdown" @pointermove="onPointermove" @pointerup="onLift" @pointercancel="onLift"
    @open="onOpen" @close="list?.closed()"
  >
    <template #trigger="{ open: isOpen }"><slot :open="isOpen" /></template>
    <MenuList ref="list" :entries="items" @choose="choose" />
  </Popover>
</template>

<style scoped>
.ui-context-menu { --ui-popover-h: 24rem; }
/* A resting finger means the menu here, not the selection of a word or Safari's own preview. */
@media (pointer: coarse) {
  .ui-context-menu > :deep(*) { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
  .ui-context-menu > :deep(*) :is(input, textarea, [contenteditable]) { -webkit-touch-callout: default; user-select: auto; -webkit-user-select: auto; }
}
</style>
