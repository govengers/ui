<script setup lang="ts">
// Popover: a panel anchored to its trigger, on the native popover attribute (D9): light dismiss and
// Escape come from the platform. place.ts puts it below its trigger (above if only that fits, else on
// the roomier side, scrolling) and keeps it there while it is open. Menu and every block with a
// custom dropdown (filters, pickers) build on it.
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { controlsIn, firstStop, rememberFocus } from '../focus'
import { boxed, follow } from '../place'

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
  role?: 'dialog' | 'menu' | 'listbox' | undefined
  /** `false` leaves the focus on the trigger: a panel with nothing but text, a list under a field. */
  autofocus?: boolean | undefined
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
let byKey = false
let escaped = false
function onPress(event: PointerEvent): void {
  byKey = escaped = false
  openOnPress = isOpen() && !panel.value?.contains(event.target as Node)
}
function onKey(event: KeyboardEvent): void {
  byKey = true
  escaped = event.key === 'Escape'
  openOnPress = false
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
  // Safari gives a pressed button no focus: then it goes back to the trigger all the same.
  const trigger = anchor()
  giveBack = rememberFocus(nowhere() && trigger ? controlsIn(boxed(trigger))[0] : undefined)
  element.showPopover()
  stay()
  if (props.autofocus) takeFocus(element)
}

function takeFocus(element: HTMLElement): void {
  const chosen = element.querySelector<HTMLElement>('[autofocus]')
  // A menu opened with the pointer marks nothing until the pointer or a key says what; the arrows
  // start from the menu itself.
  const first = props.role === 'menu' ? (byKey ? element.querySelector<HTMLElement>('[role^="menuitem"]') : null) : firstStop(element)
  ;(chosen ?? first ?? element).focus({ preventScroll: true })
}

/** Closes it and gives the focus back; if what opened it goes away with the action, its neighbour gets it. */
function hide(): void {
  const element = panel.value
  if (!element || !isOpen()) return
  const inside = element.contains(document.activeElement)
  element.hidePopover()
  if (inside) giveBack()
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
  if (!open.value) return
  panel.value?.showPopover()
  stay()
})

// A trigger that scrolled out of sight or was removed takes the panel along.
function stay(): void {
  leave()
  if (panel.value) leave = follow(anchor, panel.value, () => ({ placement: props.placement, align: props.align, matchWidth: props.matchWidth }), hide)
}
onBeforeUnmount(() => leave())

// Every way of opening and closing (toggle, v-model, light dismiss, Escape) ends here.
function onToggle(event: Event): void {
  const opened = (event as ToggleEvent).newState === 'open'
  if (!opened) {
    leave()
    // The browser gives the focus back where it was, and in Safari it was nowhere.
    if (escaped && nowhere()) giveBack()
  }
  open.value = opened
  if (opened) emit('open')
  else emit('close')
}

defineExpose({ open: show, close: hide, toggle, panel })
</script>

<template>
  <div ref="root" class="ui-popover" @pointerdown="onPress" @keydown="onKey" @focusout="onFocusOut">
    <slot name="trigger" :open="open" :toggle="toggle" :close="hide" :expanded="expanded" />
    <!-- tabindex: a press on a label or on text keeps the focus in the panel, or it would leave and close it. -->
    <div :id="id" ref="panel" popover tabindex="-1" class="ui-popover__panel ui-panel" :role="role" :aria-label="title ? undefined : label" :aria-labelledby="title ? `${id}-title` : undefined" @toggle="onToggle">
      <h2 v-if="title" :id="`${id}-title`" class="ui-popover__title">{{ title }}</h2>
      <div class="ui-popover__body ui-fade-end" :data-padded="title || $slots.actions ? '' : undefined"><slot :close="hide" /></div>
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
  max-width: calc(100vw - 2 * var(--ui-space-2));
  margin: 0;
  padding: 0;
  overflow: clip;
  background: var(--ui-raised);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
}
/* Only while it is open: a display on the closed one would overrule the browser's display: none. */
.ui-popover__panel:popover-open { display: flex; }
/* The panel itself has the focus when nothing in it wants it; it has just come, that says enough. */
.ui-popover__panel:focus-visible { outline: none; }

/* What is too long scrolls between the heading and the actions, and fades where it goes on. A
   long list sets --ui-popover-h on the Popover, so that it does not hide the page it belongs to. */
.ui-popover__body { flex: 0 1 auto; min-height: 0; max-height: var(--ui-popover-h, none); overflow: auto; overscroll-behavior: contain; }
.ui-popover__title { padding: var(--ui-space-4) var(--ui-space-4) 0; font-size: var(--ui-text-md); }
.ui-popover__body[data-padded] { max-width: 24rem; padding: var(--ui-space-4); }
.ui-popover__title + .ui-popover__body[data-padded] { padding-block-start: var(--ui-space-1); }
.ui-popover__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); padding: 0 var(--ui-space-4) var(--ui-space-4); }
</style>
