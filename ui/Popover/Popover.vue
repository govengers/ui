<script setup lang="ts">
// Popover: a panel anchored to its trigger, on the native popover attribute (D9): light dismiss and
// Escape come from the platform. place.ts puts it below its trigger (above if only that fits, over it
// where neither side has room to work in) and keeps it there while it is open. Menu and every block with a
// custom dropdown (filters, pickers) build on it.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { controlsIn, endRepeats, firstStop, rememberFocus, useFocusHandedOn } from '../focus'
import { boxed, follow, screenEdge, type Box } from '../place'

interface Point { x: number; y: number }

const props = withDefaults(defineProps<{
  /** Its heading, which also names the panel. */
  title?: string | undefined
  /** The panel's name where it has no heading. */
  label?: string | undefined
  /** `end` and `start` put it beside the trigger; `auto` flips. */
  placement?: 'auto' | 'bottom' | 'top' | 'end' | 'start' | undefined
  /** What of the panel lines up with the trigger. */
  align?: 'start' | 'center' | 'end' | undefined
  /** The panel is at least as wide as the trigger (selects, pickers). */
  matchWidth?: boolean | undefined
  /** Read as a whole, as a calendar is: without room beside the trigger it lies over it, and is not scrolled. */
  whole?: boolean | undefined
  role?: 'dialog' | 'menu' | 'listbox' | undefined
  /** `false` leaves the focus on the trigger: a panel with nothing but text, a list under a field. */
  autofocus?: boolean | undefined
  /** A point in the trigger, in px from its top left corner, to open at instead of at its edge: the pointer of a context menu. */
  at?: Point | undefined
}>(), { placement: 'auto', align: 'start', role: 'dialog', autofocus: true })

/** Open state; it works without it, too. */
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ open: []; close: [] }>()

const id = useId()
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const expanded = computed(() => ({ 'aria-expanded': open.value, 'aria-haspopup': props.role, 'aria-controls': id }))

function isOpen(): boolean {
  return panel.value?.matches(':popover-open') ?? false
}

// A press on the trigger while the panel is open closes it by light dismiss before the click
// arrives; without this the click would open it again. A key press starts a fresh gesture.
let openOnPress = false
let escaped = false
function onPress(event: PointerEvent): void {
  escaped = false
  openOnPress = isOpen() && !panel.value?.contains(event.target as Node)
}
function onKey(event: KeyboardEvent): void {
  escaped = event.key === 'Escape'
  openOnPress = false
  if (escaped && props.at && isOpen() && !event.defaultPrevented) {
    event.preventDefault()
    hide()
  }
}

// The anchor is the trigger slot's root element (the wrapper is display: contents).
function anchor(): Element | null {
  const first = root.value?.firstElementChild
  return first && first !== panel.value ? first : null
}

const nowhere = (): boolean => (document.activeElement ?? document.body) === document.body

let leave = (): void => undefined
let giveBack = (): void => undefined

function show(): void {
  const element = panel.value
  if (!element || isOpen()) return
  stay(element)
  if (!props.autofocus) return
  const first = (): HTMLElement | undefined => controlsIn(element).find((control) => control.matches('[autofocus]')) ?? firstStop(element)
  // Nothing in it to press, but more than fits: what scrolls gets the focus, for the arrow keys.
  const rest = (): HTMLElement => {
    const body = element.querySelector<HTMLElement>('.ui-popover__body')
    return body && body.scrollHeight > body.clientHeight ? body : element
  }
  const there = first() ?? rest()
  there.focus({ preventScroll: true })
  // What is built only while it is open (`v-if="open"`) is there a moment later, and comes before the actions.
  void nextTick(() => { if (document.activeElement === there) (first() ?? rest()).focus({ preventScroll: true }) })
}

/** Closes it and gives the focus back; if what opened it goes away with the action, its neighbour gets it. */
function hide(): void {
  const element = panel.value
  if (!element || !isOpen()) return
  const inside = element.contains(document.activeElement)
  element.hidePopover()
  endRepeats()
  if (inside) back(element)
}

/** The browser gives the focus back only where it was when the panel opened. While the panel fades, what had it in there keeps it. */
function back(element: HTMLElement): void {
  if (element.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  giveBack()
}

/** Tab leaving the panel and the trigger closes it, as light dismiss does for a press outside. */
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (next && !root.value?.contains(next)) panel.value?.hidePopover()
}

function toggle(): void {
  const wasOpen = openOnPress || isOpen()
  openOnPress = false
  if (wasOpen) hide()
  else show()
}

watch(open, value => (value ? show() : hide()))
// Open from the start: nobody asked for it, so the focus stays where it is.
onMounted(() => {
  if (open.value && panel.value) stay(panel.value)
})

/** Where it stands: at the trigger, or at a point in it that moves with it. The menu of a table row stands at the row: with a name on
    two lines that is higher than the button, and what one acts on stays in sight. */
function place(): Element | Box | null {
  const trigger = anchor()
  const row = props.role === 'menu' ? trigger?.closest('tr') : undefined
  if (!trigger || (!props.at && !row)) return trigger
  if (!trigger.isConnected) return null
  const within = boxed(trigger)
  const { left, top, width, height } = within.getBoundingClientRect()
  if (props.at) return { left: left + props.at.x, top: top + props.at.y, width: 0, height: 0, within }
  const line = row!.getBoundingClientRect()
  // A row drawn as a card is much higher: its menu stays at the button.
  return line.height < 3 * height ? { left, top: line.top, width, height: line.height, within } : trigger
}

/** What is read as a whole would lie over its trigger where it fits on neither side. The page goes on until it fits under it,
    or at the end of a page over it, so that what is being changed stays in sight. */
function makeRoom(trigger: Element, element: HTMLElement): void {
  element.style.maxHeight = ''
  const needs = element.offsetHeight && element.offsetHeight + screenEdge + 4
  const fits = (): boolean => {
    const { top, bottom } = trigger.getBoundingClientRect()
    return Math.max(top, document.documentElement.clientHeight - bottom) >= needs
  }
  for (const block of ['start', 'end'] as const) if (!fits()) trigger.scrollIntoView({ block })
}

/** Whoever uses it has heard `open` and not yet `close`. */
let told = false
// A trigger that scrolled out of sight or was removed takes the panel along.
function stay(element: HTMLElement): void {
  // Safari gives a pressed button no focus: then it goes back to the trigger all the same.
  const trigger = anchor()
  giveBack = rememberFocus(nowhere() && trigger ? controlsIn(boxed(trigger))[0] : undefined)
  element.showPopover()
  endRepeats()
  leave()
  if (props.whole && trigger) makeRoom(boxed(trigger), element)
  const end = follow(place, element, () => ({ placement: props.placement, align: props.align, matchWidth: props.matchWidth, whole: props.whole, cover: props.autofocus || props.role === 'menu' }), hide)
  if (props.at) window.addEventListener('pointerdown', onPressBeside, true)
  leave = () => {
    end()
    window.removeEventListener('pointerdown', onPressBeside, true)
  }
  open.value = true
  // Closed and opened again in one go, the browser tells of neither.
  if (told) emit('close')
  told = true
  emit('open')
}
useFocusHandedOn(panel, () => giveBack())
onBeforeUnmount(() => leave())

// Opened at a point it is a manual popover, and closes itself: the browser takes the end of the press
// that opened it, on a Mac or after a long touch, for a press beside it.
function onPressBeside(event: PointerEvent): void {
  if (!panel.value?.contains(event.target as Node)) panel.value?.hidePopover()
}

// Every way of closing (toggle, v-model, light dismiss, Escape) ends here.
function onToggle(event: Event): void {
  if ((event as ToggleEvent).newState === 'open') return
  leave()
  if (escaped && panel.value && (nowhere() || panel.value.contains(document.activeElement))) back(panel.value)
  open.value = false
  told = false
  emit('close')
}

defineExpose({ open: show, close: hide, toggle, panel })
</script>

<template>
  <div ref="root" class="ui-popover" @pointerdown="onPress" @keydown="onKey" @focusout="onFocusOut">
    <slot name="trigger" :open="open" :toggle="toggle" :close="hide" :expanded="expanded" />
    <!-- tabindex: a press on a label or on text keeps the focus in the panel, or it would leave and close it. -->
    <div :id="id" ref="panel" :popover="at ? 'manual' : 'auto'" tabindex="-1" class="ui-popover__panel ui-panel" :role="role" :aria-label="title ? undefined : label" :aria-labelledby="title ? `${id}-title` : undefined" @toggle="onToggle">
      <h2 v-if="title" :id="`${id}-title`" class="ui-popover__title">{{ title }}</h2>
      <div class="ui-popover__middle"><div class="ui-popover__body" tabindex="-1" :class="title || role === 'menu' ? 'ui-fade-y' : 'ui-fade-end'" :data-padded="title || $slots.actions ? '' : undefined"><slot :close="hide" /></div></div>
      <div v-if="$slots.actions" class="ui-popover__actions"><slot name="actions" :close="hide" /></div>
    </div>
  </div>
</template>

<style scoped>
/* No box of its own: the trigger lays out as if it were the parent's child (full-width fields). */
.ui-popover { display: contents; }

/* The UA centres a popover (inset: 0, margin: auto); the script sets top, left and max-height. It
   grows out of its trigger by .ui-panel in ui/motion.css. */
.ui-popover__panel {
  inset: auto;
  z-index: var(--ui-z-overlay);
  flex-direction: column;
  width: max-content;
  /* Of the screen, without its scrollbar: 100vw has that in it. */
  max-width: calc(100% - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  /* Mostly it is the middle that scrolls. */
  overflow: hidden auto;
  overscroll-behavior: contain;
  background: var(--ui-raised);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  /* The lines in it are of its own ground: by night those of the page are the colour of the panel. */
  --ui-divider: var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
}
/* Only while it is open: a display on the closed one would overrule the browser's display: none. */
.ui-popover__panel:popover-open { display: flex; }
/* The panel itself has the focus when nothing in it wants it, or its middle has it to be scrolled by the arrow keys. The
   ring stands inside, around the whole: what scrolls would cover one outside, and the middle fades at its ends. */
.ui-popover__panel:is(:focus-visible, :has(> .ui-popover__middle > .ui-popover__body:focus-visible)) { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
.ui-popover__body:focus-visible { outline: none; }

/* What is too long scrolls between the heading and the actions, and fades where it goes on; at its head
   only under a title of ours, for a head of its own that sticks there would fade with it. A
   long list sets --ui-popover-h on the Popover, so that it does not hide the page it belongs to. The
   middle gives way, but to no less than 8rem: its height is not used as one, it only limits the least
   height of a flex item. Below that (a phone on its side, large text) all of the panel scrolls. */
.ui-popover__middle { flex: 0 1 content; height: 8rem; display: flex; flex-direction: column; min-width: 0; }
/* Its own scroll box: a head that sticks in it stands at its edge, not under the bars of the page it was opened from. */
.ui-popover__body { --ui-sticky-top: 0px; --ui-sticky-bottom: 0px; flex: 0 1 auto; min-height: 0; max-height: var(--ui-popover-h, none); overflow: auto; overscroll-behavior: contain; }
.ui-popover__title { padding: var(--ui-space-4) var(--ui-space-4) 0; font-size: var(--ui-text-md); overflow-wrap: anywhere; }
.ui-popover__body[data-padded] { max-width: 24rem; padding: var(--ui-space-4); }
.ui-popover__title + .ui-popover__middle > .ui-popover__body[data-padded] { padding-block-start: var(--ui-space-1); }
.ui-popover__middle:not(:last-child) > .ui-popover__body { padding-block-end: var(--ui-space-1); }
.ui-popover__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--ui-space-4) var(--ui-space-4); border-block-start: var(--ui-border-width) solid transparent; }
/* A line over the actions while there is more under them: an edge that falls between two rows has no text to fade. */
@supports (timeline-scope: --any) {
  .ui-popover__panel { timeline-scope: --ui-popover-more; }
  .ui-popover__body { scroll-timeline: --ui-popover-more block; }
  .ui-popover__actions { animation: ui-popover-more 1ms linear both; animation-timeline: --ui-popover-more; animation-range: calc(100% - 1rem) 100%; }
}
@keyframes ui-popover-more { from { border-block-start-color: var(--ui-raised-line); } }
</style>
