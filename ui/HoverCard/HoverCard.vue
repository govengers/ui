<script lang="ts">
import { oneAtATime } from '../Tooltip/tooltip'

/** Milliseconds a pointer rests on the name, or the focus stays there, before the card comes: less would follow every move across a list. */
export const cardDelay = 400
/** The same beside a card that was just read: enough to pass over a name on the way to the next. */
export const cardNext = 80
/** Milliseconds a card survives after the pointer left, for the way over to it on the diagonal. */
export const cardGrace = 200
const { waits, claim, release, isWarm, forget } = oneAtATime()
/** Somebody opened a card by a press: until it closes, no other one comes by hover or focus. */
let pinned: object | undefined
export { forget }
</script>

<script setup lang="ts">
// HoverCard: who or what a name is, beside the name. Resting on it with a pointer or the keyboard
// shows the card, a press on a button keeps it, and a link stays a link. The panel is a manual popover
// that is in the page only while it is seen; place.ts puts it at the name.
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useId } from 'vue'
import { endRepeats, firstStop, rememberFocus, useFocusHandedOn } from '../focus'
import { boxed, follow } from '../place'
import { away, focusVisible, givenBack, modalOpening } from '../Tooltip/tooltip'

const props = withDefaults(defineProps<{
  /** Names the card for assistive technology: who or what it is about. */
  label: string
  placement?: 'auto' | 'bottom' | 'top' | 'end' | 'start' | undefined
  align?: 'start' | 'center' | 'end' | undefined
}>(), { placement: 'auto', align: 'start' })

const emit = defineEmits<{ open: []; close: [] }>()

const id = useId()
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
/** What holds it: the pointer, the focus on the name, or a press; then it stays until it is closed. */
const by = ref<'hover' | 'focus' | 'press'>()
/** In the page: while it is shown, and on its way out. */
const present = ref(false)
/** It stands at once: by key, or beside one that was just read. */
const still = ref(false)
const gap = 6
const self = {}
let trigger: HTMLElement | null = null
let delay: ReturnType<typeof setTimeout> | undefined
let grace: ReturnType<typeof setTimeout> | undefined
let leave = (): void => undefined
let giveBack = (): void => undefined
/** The name was pressed, or the card sent away: nothing comes back until the pointer or the focus has left. */
let settled = false

/** A link goes where it goes; only a button has a press to spare. */
const isLink = (): boolean => trigger?.matches('a[href]') ?? false

function wait(how: 'hover' | 'focus'): void {
  if (delay !== undefined) return
  delay = setTimeout(() => void show(how), isWarm() ? cardNext : cardDelay)
  waits(stop)
  document.addEventListener('keydown', onEscapeBefore, true)
}

function stop(): void {
  clearTimeout(delay)
  delay = undefined
  clearTimeout(grace)
  document.removeEventListener('keydown', onEscapeBefore, true)
}

/** Sent away before it came. The key is not used up: a dialog under it closes. */
function onEscapeBefore(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  stop()
  settled = true
}

const focusOnName = (): boolean => !!trigger?.contains(document.activeElement) && focusVisible(document.activeElement!)

function onOver(event: PointerEvent): void {
  if (event.pointerType === 'touch' || settled) return
  clearTimeout(grace)
  if (!by.value) wait('hover')
  tell()
}

/** A pointer that moves in a card that the focus had brought wants something in it. One on the name does not: Tab still goes on to the next name. */
function onWake(event: PointerEvent): void {
  if (event.pointerType === 'touch' || by.value !== 'focus') return
  by.value = 'hover'
  tell()
}

// pointerover and pointerout bubble: a move between children of the name or onto the card is no leave.
function onOut(event: PointerEvent): void {
  const next = event.relatedTarget as Node | null
  if (next && (trigger?.contains(next) || panel.value?.contains(next))) return
  stop()
  // The focus on the name waits for the card, too, wherever the pointer goes.
  if (!by.value && !settled && focusOnName()) wait('focus')
  settled = false
  if (by.value === 'hover') grace = setTimeout(() => (focusOnName() ? (by.value = 'focus', tell()) : hide()), cardGrace)
}

function onFocusIn(event: FocusEvent): void {
  if (!trigger || by.value || settled || givenBack || !focusVisible(event.target as Element) || modalOpening(trigger, event.relatedTarget as Node | null)) return
  wait('focus')
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (next && root.value?.contains(next)) return
  // The window lost the focus, not the card: it is still there when somebody comes back.
  if (!next && by.value === 'press') return
  stop()
  settled = false
  if (by.value !== 'hover') hide()
}

function onClick(event: MouseEvent): void {
  stop()
  const wasPressed = by.value === 'press'
  if (isLink() || wasPressed) dismiss()
  else void enter(event.detail === 0)
}

function onTriggerKey(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' || !by.value || by.value === 'press') return
  event.preventDefault()
  void enter(true)
}

/** Keeps it open and goes in. By key it stands there at once. */
async function enter(byKey = false): Promise<void> {
  if (byKey) {
    still.value = true
    endRepeats()
  }
  await show('press')
  // Not inert any more.
  await nextTick()
  const element = panel.value
  if (by.value !== 'press' || !element || element.contains(document.activeElement)) return
  ;(firstStop(element) ?? element).focus({ preventScroll: true })
}

/** Closed by the person: with the focus back on the name, and nothing comes while the pointer still rests there. */
function dismiss(): void {
  const inside = panel.value?.contains(document.activeElement) ?? false
  settled = inside || (trigger?.matches(':hover') ?? false)
  hide()
  if (inside) {
    (document.activeElement as HTMLElement).blur()
    giveBack()
  }
}

/** What opened in the card, a menu or a tooltip, closes first. */
function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if ([...(panel.value?.querySelectorAll('[popover]') ?? [])].some(inner => inner.matches(':popover-open'))) return
  // Cancelled, so a dialog under the card stays for the next Escape.
  event.preventDefault()
  dismiss()
}

function onPressBeside(event: PointerEvent): void {
  const target = event.target as Node
  if (!panel.value?.contains(target) && !trigger?.contains(target)) hide()
}

/** What a button says about its card. A link says nothing: what the card shows is on the page behind it. */
function tell(): void {
  if (!trigger || isLink()) return
  const open = by.value !== undefined && by.value !== 'focus'
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-expanded', String(open))
  if (open) trigger.setAttribute('aria-controls', id)
  else trigger.removeAttribute('aria-controls')
}

async function show(how: 'hover' | 'focus' | 'press'): Promise<void> {
  stop()
  if (how !== 'press' && pinned && pinned !== self) return
  const fresh = !by.value
  // Also for a press in a card that only the pointer had brought.
  if (how === 'press' && by.value !== 'press') giveBack = rememberFocus(trigger)
  by.value = how
  pinned = how === 'press' ? self : undefined
  tell()
  if (!fresh) return
  still.value ||= how === 'focus' || isWarm()
  claim(hide)
  present.value = true
  document.addEventListener('keydown', onKey)
  window.addEventListener('pointerdown', onPressBeside, true)
  // Before it is drawn: what loads for the card is asked for now.
  emit('open')
  await nextTick()
  const element = panel.value
  if (!by.value || !element) return
  element.showPopover()
  leave()
  // It may still grow, when what it loads arrives: the side is chosen for a card of that size, so it does not jump.
  leave = follow(() => trigger, element, () => ({ placement: props.placement, align: props.align, gap, height: Math.max(320, element.offsetHeight), cover: by.value === 'press' }), hide)
}

function hide(now: unknown = false): void {
  stop()
  if (!by.value) return
  by.value = undefined
  if (pinned === self) pinned = undefined
  release(hide)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onPressBeside, true)
  leave()
  tell()
  emit('close')
  void goOut(now === true || still.value)
}

async function goOut(now: boolean): Promise<void> {
  await away(panel.value, now)
  // Shown again meanwhile: it turned round where it was.
  if (by.value) return
  present.value = still.value = false
}

// pointermove, not pointerover: a name that scrolls or comes to light under a pointer at rest asks for nothing.
const heard = [['pointermove', onOver], ['pointerout', onOut], ['focusin', onFocusIn], ['focusout', onFocusOut], ['click', onClick], ['keydown', onTriggerKey]] as const
function listen(element: Element, add: boolean): void {
  for (const [type, listener] of heard) element[add ? 'addEventListener' : 'removeEventListener'](type, listener as EventListener)
}

// The name: the slot's first element with a box. Looked for after every render, so a slot that swaps
// its element keeps its card.
function bind(): void {
  const first = root.value?.firstElementChild
  const next = first && first !== panel.value ? boxed(first) as HTMLElement : null
  if (next !== trigger) {
    dismiss()
    if (trigger) listen(trigger, false)
    trigger = next
    settled = false
    if (trigger) listen(trigger, true)
  }
  tell()
}

onMounted(bind)
onUpdated(bind)
useFocusHandedOn(panel, () => giveBack())
onBeforeUnmount(() => {
  hide()
  if (trigger) listen(trigger, false)
  trigger = null
})

/** `show` lets it be seen without a press and without the focus, for the first look at something new. */
defineExpose({ show: () => show('hover'), close: dismiss })
</script>

<template>
  <span ref="root" class="ui-hover-card">
    <slot />
    <!-- What is in it is inert while only the focus on the name holds it: a list of thirty names has no sixty more
         stops for Tab. The box is not, so that a pointer that comes finds it and wakes it. -->
    <div
      v-if="present"
      :id="id"
      ref="panel"
      popover="manual"
      tabindex="-1"
      role="dialog"
      class="ui-hover-card__panel ui-panel"
      :aria-label="label"
      :data-still="still || undefined"
      :style="{ '--ui-hover-card-gap': `${gap}px` }"
      @pointerover="onOver"
      @pointermove="onWake"
      @pointerout="onOut"
      @focusin="show('press')"
      @focusout="onFocusOut"
    >
      <div class="ui-hover-card__body ui-fade-y" :inert="by === 'focus' || undefined"><slot name="card" :close="dismiss" /></div>
    </div>
  </span>
</template>

<style scoped>
/* No box of its own: the name stands in its line as if this were not there. */
.ui-hover-card { display: contents; }

/* It may stand in a heading, a table head or a link's line: everything that is inherited is set. */
.ui-hover-card__panel {
  inset: auto;
  z-index: var(--ui-z-overlay);
  width: max-content;
  min-width: min(15rem, 100% - 2 * var(--ui-space-2));
  max-width: min(22rem, 100% - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  overflow: visible;
  background: var(--ui-raised);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
  font-family: var(--ui-font-sans);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-normal);
  line-height: var(--ui-leading);
  letter-spacing: normal;
  text-align: start;
  white-space: normal;
}
/* Only while it is open: a display on the closed one would overrule the browser's display: none. */
.ui-hover-card__panel:popover-open { display: flex; flex-direction: column; }
.ui-hover-card__panel[data-still] { transition: none; }
/* The panel itself has the focus when nothing in it wants it. */
.ui-hover-card__panel:focus-visible { outline-offset: -2px; }
.ui-hover-card__body { min-height: 0; padding: var(--ui-space-4); border-radius: inherit; overflow: auto; overscroll-behavior: contain; }

/* The gap to the name belongs to the card, so a pointer of any speed reaches it (WCAG 2.2 SC 1.4.13). */
.ui-hover-card__panel::before { content: ""; position: absolute; z-index: -1; }
.ui-hover-card__panel[data-placement="bottom"]::before { inset: calc(-1 * (var(--ui-hover-card-gap) + var(--ui-border-width))) 0 100%; }
.ui-hover-card__panel[data-placement="top"]::before { inset: 100% 0 calc(-1 * (var(--ui-hover-card-gap) + var(--ui-border-width))); }
.ui-hover-card__panel[data-placement="end"]::before { inset-block: 0; inset-inline: calc(-1 * (var(--ui-hover-card-gap) + var(--ui-border-width))) 100%; }
.ui-hover-card__panel[data-placement="start"]::before { inset-block: 0; inset-inline: 100% calc(-1 * (var(--ui-hover-card-gap) + var(--ui-border-width))); }
</style>
