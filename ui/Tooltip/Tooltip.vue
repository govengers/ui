<script setup lang="ts">
// Tooltip: one plain sentence on hover and keyboard focus (D90, APG Tooltip pattern). It wraps one
// element (the default slot) or, without a slot, sits inside its trigger. The first one waits, its
// neighbours follow at once. The panel is a manual popover rendered only while it is seen and placed
// by ui/place.ts; touch shows nothing, unless a press is a question (press="show").
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useId, useSlots } from 'vue'
import { controlsIn } from '../focus'
import Kbd from '../Kbd/Kbd.vue'
import { boxed, follow } from '../place'
import type { Keys } from '../shortcuts'
import { away, claim, focusVisible, givenBack, isWarm, modalOpening, release, tooltipDelay, tooltipGrace, waits, waitsNoMore, wrapped } from './tooltip'

const props = withDefaults(defineProps<{
  text: string
  /** description: the trigger's aria-describedby names the panel. label: the trigger names itself, the panel is hidden from assistive technology. */
  kind?: 'description' | 'label' | undefined
  placement?: 'auto' | 'bottom' | 'top' | 'end' | undefined
  /** The shortcut that does the same as the trigger, drawn after the text. */
  keys?: Keys | undefined
  /** show: a press shows it, by a finger too, and hides nothing. For a trigger whose press does nothing else: why it is disabled. */
  press?: 'hide' | 'show' | undefined
}>(), { kind: 'description', placement: 'auto', press: 'hide' })

const slots = useSlots()
const id = useId()
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const shown = ref(false)
/** In the page: while it is shown, and on its way out. */
const present = ref(false)
/** It stands at once: by key, or beside one that was just read. */
const still = ref(false)
const gap = 4
let trigger: Element | null = null
let delay: ReturnType<typeof setTimeout> | undefined
let grace: ReturnType<typeof setTimeout> | undefined
let leave = () => {}
/** Shown by keyboard focus or a finger: it stays until blur, a press elsewhere or Escape, wherever the pointer goes (APG). */
let focused = false
/** A pointer pressed the trigger, or Escape sent the panel away under it: hover shows nothing until it left. */
let pressed = false

/** Somebody wrapped another one around this trigger, and that one says more. */
const outdone = () => !slots.default && !!trigger && wrapped.has(trigger)

function onOver(event: PointerEvent) {
  if (event.pointerType === 'touch' || pressed || outdone()) return
  clearTimeout(grace)
  if (shown.value || delay !== undefined) return
  delay = setTimeout(show, isWarm() ? 0 : tooltipDelay)
  waits(calm)
  document.addEventListener('keydown', onKey, true)
}

/** It does not wait any longer. */
function calm() {
  clearTimeout(delay)
  delay = undefined
  waitsNoMore(calm)
  if (!shown.value) document.removeEventListener('keydown', onKey, true)
}

// pointerout bubbles: a move between children of the trigger or onto the panel is no leave.
function onOut(event: PointerEvent) {
  const next = event.relatedTarget as Node | null
  if (next && (trigger?.contains(next) || panel.value?.contains(next))) return
  pressed = false
  calm()
  if (shown.value && !focused) {
    clearTimeout(grace)
    grace = setTimeout(hide, tooltipGrace)
  }
}

function keep() {
  clearTimeout(grace)
}

// A press on the panel, a child of the trigger in the inside form, leaves the pointer off the trigger.
function onPress(event: PointerEvent) {
  if (props.press === 'show' && !panel.value?.contains(event.target as Node)) {
    // A finger may be about to scroll: its press counts when it is lifted.
    if (event.pointerType !== 'touch') void show()
    return
  }
  pressed = !panel.value?.contains(event.target as Node)
  hide()
}

function onLift(event: PointerEvent) {
  if (props.press !== 'show' || event.pointerType !== 'touch' || panel.value?.contains(event.target as Node)) return
  focused = true
  void show()
}

function onClick({ target }: Event) {
  // An arrow key clicks the radio it goes to: somebody who comes by with the keys reads its word there.
  const passing = focused && target instanceof HTMLInputElement && target.type === 'radio'
  if (props.press === 'hide' && !passing) hide()
}

/** Asked for again after Escape: a disabled button takes the key, but gives no click. */
function onAsk(event: KeyboardEvent) {
  if (props.press !== 'show' || event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return
  focused = true
  void show()
}

/** A finger leaves no focus on a button in Safari, so no blur would end it. */
function onElsewhere(event: Event) {
  if (!trigger?.contains(event.target as Node)) hide()
}

// The trigger's own menu or popover is open (Popover binds aria-haspopup and aria-expanded on it):
// a tooltip would lie over it and take the first Escape.
function popupOpen() {
  return !!trigger?.hasAttribute('aria-haspopup') && trigger.getAttribute('aria-expanded') === 'true'
}

function onFocusIn(event: FocusEvent) {
  if (!trigger || outdone() || givenBack || popupOpen() || !focusVisible(event.target as Element) || modalOpening(trigger, event.relatedTarget as Node | null)) return
  focused = true
  void show()
}

function onFocusOut(event: FocusEvent) {
  if (!trigger?.contains(event.relatedTarget as Node | null)) hide()
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  // Cancelled, so a modal dialog or a popover under the tooltip stays for the next Escape. One that only waits takes nothing.
  if (shown.value) event.preventDefault()
  // Sent away: the pointer that still rests there does not bring it back.
  pressed = trigger?.matches(':hover') ?? false
  hide()
}

/** Who the text is about: the one control in a box around it, as in CopyButton and Input. */
let described: Element | undefined
function subject(): Element | undefined {
  const [only, more] = slots.default && trigger ? controlsIn(trigger) : []
  return (more ? undefined : only) ?? trigger ?? undefined
}
// Its own ids stay; the panel's id is in the list only while the panel exists.
function describe(on: boolean) {
  const target = described ??= subject()
  if (!target) return
  if (!on) described = undefined
  const ids = (target.getAttribute('aria-describedby') ?? '').split(' ').filter(token => token && token !== id)
  if (on) ids.push(id)
  if (ids.length > 0) target.setAttribute('aria-describedby', ids.join(' '))
  else target.removeAttribute('aria-describedby')
}

async function show() {
  calm()
  clearTimeout(grace)
  if (shown.value || popupOpen()) return
  still.value = focused || isWarm()
  claim(hide)
  shown.value = present.value = true
  // Capture: a piece that stops Escape on its way up must not keep the tooltip open.
  document.addEventListener('keydown', onKey, true)
  if (props.press === 'show') document.addEventListener('pointerdown', onElsewhere, true)
  await nextTick()
  if (!shown.value || !panel.value) return
  // While another panel is on its way in the browser may refuse this one: then that panel has the word.
  try { panel.value.showPopover() } catch { return hide() }
  if (props.kind === 'description') describe(true)
  // A show, hide and show in one task reaches this line twice: one loop only.
  leave()
  // Its trigger may open a panel meanwhile, by a shortcut or a push: that takes its place.
  leave = follow(() => (popupOpen() ? null : trigger), panel.value, () => ({ placement: props.placement, align: 'center', gap, whole: true }), hide)
}

function hide(now: unknown = false) {
  calm()
  clearTimeout(grace)
  focused = false
  if (!shown.value) return
  shown.value = false
  release(hide)
  document.removeEventListener('keydown', onKey, true)
  document.removeEventListener('pointerdown', onElsewhere, true)
  leave()
  describe(false)
  void goOut(now === true)
}

async function goOut(now: boolean): Promise<void> {
  await away(panel.value, now)
  // Shown again meanwhile: it turned round where it was.
  if (!shown.value) present.value = false
}

// Listeners sit on the trigger itself, never on a common ancestor, so they hold in both forms. A
// click is a press by any means: Enter and Space hide it too. pointermove, not pointerover: a button
// that scrolls or comes to light under a pointer at rest asks for nothing.
function listen(element: Element, add: boolean) {
  for (const [type, listener] of [['pointermove', onOver], ['pointerout', onOut], ['focusin', onFocusIn], ['focusout', onFocusOut], ['pointerdown', onPress], ['pointerup', onLift], ['click', onClick], ['keydown', onAsk]] as const) {
    if (add) element.addEventListener(type, listener as EventListener)
    else element.removeEventListener(type, listener as EventListener)
  }
}

// The trigger: the slot's first element with a box, or the element this Tooltip sits in. Checked
// again after every render, so a slot that swaps its element keeps its tooltip.
function bind() {
  const first = root.value?.firstElementChild
  const found = (slots.default ? first && boxed(first) : root.value?.parentElement) ?? null
  const next = found === panel.value ? null : found
  // The page may have set another description on it meanwhile.
  if (next === trigger) return shown.value && props.kind === 'description' ? describe(true) : undefined
  hide()
  drop()
  trigger = next
  pressed = false
  if (!trigger) return
  listen(trigger, true)
  if (slots.default) wrapped.add(trigger)
}

function drop() {
  if (!trigger) return
  listen(trigger, false)
  if (slots.default) wrapped.delete(trigger)
}

onMounted(bind)
onUpdated(bind)
onBeforeUnmount(() => {
  hide()
  drop()
  trigger = null
})
</script>

<template>
  <span ref="root" class="ui-tooltip">
    <slot />
    <span
      v-if="present"
      :id="id"
      ref="panel"
      popover="manual"
      role="tooltip"
      class="ui-tooltip__panel ui-panel"
      :data-still="still || undefined"
      :style="{ '--ui-tooltip-gap': `${gap}px` }"
      :aria-hidden="kind === 'label' || !$slots.default ? 'true' : undefined"
      @pointerover="keep"
      @pointerout="onOut"
      @pointerdown="hide"
    ><span class="ui-tooltip__text">{{ text }}</span><Kbd v-if="keys" :keys="keys" hint /></span>
  </span>
</template>

<style scoped>
/* No box of its own: in the wrapper form the trigger lays out as the parent's child. */
.ui-tooltip { display: contents; }

/* The UA centres a popover (inset: 0, margin: auto); place.ts sets top and left. Inside a button
   or a table header the panel would inherit their font, colour and case, so it sets them. The
   panel inverts the page (D106): on the Card, Dialog or Table it mostly sits on, a surface ground
   would match what is under it. The border is the page's surface colour: an edge where the panel
   meets the top bar's chrome, which equals the ink in light themes; forced colours draw it too. */
.ui-tooltip__panel {
  inset: auto;
  z-index: var(--ui-z-overlay);
  align-items: center;
  gap: var(--ui-space-2);
  width: max-content;
  /* With large text that is more than a phone has. */
  max-width: min(var(--ui-tooltip-w), calc(100% - 2 * var(--ui-space-2)));
  margin: 0;
  padding: var(--ui-space-1) var(--ui-space-2);
  background: var(--ui-ink);
  color: var(--ui-surface);
  border: var(--ui-border-width) solid var(--ui-surface);
  border-radius: var(--ui-radius-control);
  box-shadow: var(--ui-shadow-md);
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-normal);
  line-height: var(--ui-leading);
  letter-spacing: normal;
  text-align: start;
  text-transform: none;
  white-space: normal;
  overflow-wrap: anywhere;
  overflow: visible;
}
.ui-tooltip__panel:popover-open { --_time: var(--ui-duration-fast); display: flex; }
.ui-tooltip__panel[data-still] { transition: none; }
/* No single word on the last line. Not `balance`: its lines are shorter than the panel, and the keys
   would stand away from them. */
.ui-tooltip__text { text-wrap: pretty; }

/* A bridge over the gap to the trigger is part of the panel, so a pointer of any speed reaches it
   (WCAG 2.2 SC 1.4.13, hoverable). Its depth is the script's gap (--ui-tooltip-gap, set on the
   panel from the same constant place.ts gets) plus the border, at any root font size; it lives as
   long as the panel and a press on it hides the panel. */
.ui-tooltip__panel::before { content: ""; position: absolute; }
.ui-tooltip__panel[data-placement="bottom"]::before { inset: calc(-1 * (var(--ui-tooltip-gap) + var(--ui-border-width))) 0 100%; }
.ui-tooltip__panel[data-placement="top"]::before { inset: 100% 0 calc(-1 * (var(--ui-tooltip-gap) + var(--ui-border-width))); }
.ui-tooltip__panel[data-placement="end"]::before { inset-block: 0; inset-inline: calc(-1 * (var(--ui-tooltip-gap) + var(--ui-border-width))) 100%; }
.ui-tooltip__panel[data-placement="start"]::before { inset-block: 0; inset-inline: 100% calc(-1 * (var(--ui-tooltip-gap) + var(--ui-border-width))); }
</style>
