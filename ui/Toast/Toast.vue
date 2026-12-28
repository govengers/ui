<script setup lang="ts">
// Toast: the host for the queue in toast.ts. Mount it once, in the application's frame, then call
// toast() from anywhere. It stands above whatever else is at the bottom of the screen, moves into the
// dialog that is open, where it can still be pressed, and says its messages to a screen reader. F6 goes
// there and back.
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { controlsIn, rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import { swallowRest } from '../modal'
import { useShortcuts } from '../shortcuts'
import { swipe } from '../swipe'
import { useClock } from './clock'
import { useStand } from './stand'
import { dismiss, hosts, onScreen, toastItem, toasts, visibleToasts, type ToastItem, type ToastOptions } from './toast'
import { useVoice } from './voice'

const props = defineProps<{
  /** Renders these in the page flow instead of the queue, without timers. Docs and previews only. */
  preview?: ToastOptions[] | undefined
}>()

const { t } = useI18n()
const id = useId()
const host = ref<HTMLElement | null>(null)
const marks = { neutral: undefined, success: 'circle-check', warning: 'triangle-exclamation-point', danger: 'circle-exclamation-point' } as const

// Mounted twice, the later one speaks: every message stands there once.
const me = Symbol('toasts')
if (!props.preview) hosts.push(me)
onBeforeUnmount(() => { if (hosts.includes(me)) hosts.splice(hosts.indexOf(me), 1) })
const speaks = computed(() => hosts.at(-1) === me)
const queue = computed(() => (speaks.value ? [...toasts] : []))

/** Three hide a third of a phone, upright or on its side. */
const narrow = matchMedia('(max-width: 48rem), (max-height: 28rem)')
const room = ref(narrow.matches ? 2 : visibleToasts)
const measure = (): void => void (room.value = narrow.matches ? 2 : visibleToasts)
narrow.addEventListener('change', measure)
onBeforeUnmount(() => narrow.removeEventListener('change', measure))

/** The person asked for those that wait, too. */
const all = ref(false)
const shown = computed<readonly ToastItem[]>(() => props.preview?.map((options, index) => toastItem(options, -1 - index)) ?? (all.value ? queue.value : onScreen(queue.value, room.value)))
/** How many wait, or would. */
const more = computed(() => Math.max(0, queue.value.length - room.value))
watch(more, (now) => { if (now === 0) all.value = false })

const { count, onPointerenter, onPointerleave, hold } = useClock(host, computed(() => (props.preview ? [] : shown.value)), () => all.value)
const { modal, spot, lower } = props.preview ? { modal: ref(null), spot: ref('end'), lower: () => undefined } : useStand(host, shown)
const lines = useVoice(queue)

// ---- A finger pushes it off the screen ----

function onPointerdown(item: ToastItem, event: PointerEvent): void {
  if (event.pointerType === 'mouse' || props.preview) return
  hold()
  const element = event.currentTarget as HTMLElement
  swipe(event, element, ['left', 'right'], (way) => {
    element.dataset['gone'] = way
    dismiss(item.id)
  })
}

// ---- The keyboard: there, back, and on to the next one ----

let back = (): void => undefined
function onFocusin({ relatedTarget }: FocusEvent): void {
  if (!host.value?.contains(relatedTarget as Node | null)) back = rememberFocus(relatedTarget as Element | null)
  count()
}
/** Back to where the focus was before it came here, or beside it when that is gone. */
function goBack(inView: boolean): void {
  ;(document.activeElement as HTMLElement | null)?.blur()
  back()
  if (inView && document.activeElement !== document.body) document.activeElement?.scrollIntoView({ block: 'nearest' })
}
function onF6(): void {
  if (host.value?.contains(document.activeElement)) return goBack(true)
  const newest = shown.value.reduce((one, other) => (one.turn > other.turn ? one : other))
  const element = host.value?.querySelector(`[data-toast="${newest.id}"]`)
  if (element) controlsIn(element)[0]?.focus()
}
function onEscape(event: KeyboardEvent): void {
  // The dialog around it stays open.
  event.preventDefault()
  event.stopPropagation()
  goBack(true)
}
useShortcuts(() => t('ui.shortcutsEverywhere'), () => (speaks.value ? [{ keys: 'f6', label: t('ui.toastsGo'), run: onF6, inFields: true, when: shown.value.length > 0 }] : []), { overModals: true })

/**
 * The person closes the one that holds the focus. With the keyboard the next toast itself takes it,
 * where a second press closes nothing, else what had it before. After a pointer, or when its action
 * was taken, it only goes back, so that the time of the others runs again.
 */
function close(item: ToastItem, event: MouseEvent, acted = false): void {
  const closing = (event.currentTarget as HTMLElement).closest('[data-toast]')
  if (!props.preview && closing?.contains(document.activeElement)) {
    // A click by keyboard counts no presses.
    const byKeyboard = event.detail === 0
    const others = [...host.value?.querySelectorAll<HTMLElement>('[data-toast]:not([inert])') ?? []].filter((other) => other !== closing)
    const next = others.find((other) => closing.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) ?? others.at(-1)
    if (byKeyboard && !acted && next) takeFocus(next)
    else goBack(byKeyboard)
    // Enter is still down: its repeats must not press what has the focus now.
    if (byKeyboard) swallowRest()
  }
  dismiss(item.id)
}
function takeFocus(next: HTMLElement): void {
  // Focusable only for as long: a click on the words of a toast must not focus it and hold its time.
  // Another window in front blurs it but leaves it the active element.
  next.tabIndex = -1
  const unset = (): void => {
    if (document.activeElement === next) return
    next.removeAttribute('tabindex')
    next.removeEventListener('blur', unset)
  }
  next.addEventListener('blur', unset)
  next.focus()
}
/** A double click acts once: its second half is over the toast that slid or came into the place of the first. */
let pressedAt = -Infinity
function presses(event: MouseEvent): boolean {
  const second = event.detail > 1 && event.timeStamp - pressedAt < 250
  pressedAt = event.timeStamp
  return !second
}
function run(item: ToastItem, event: MouseEvent): void {
  // On its way out it can still be under the pointer.
  if (!presses(event) || (!props.preview && !toasts.includes(item))) return
  close(item, event, true)
  item.action?.run()
}
function closeAll(event: MouseEvent): void {
  if (host.value?.contains(document.activeElement)) goBack(event.detail === 0)
  toasts.splice(0)
}

/** On its way out it leaves the flow and stays where it stood; the others slide into its place. */
function pin(element: Element): void {
  const item = element as HTMLElement
  if (item.contains(document.activeElement)) goBack(false)
  // By the edge that stands still while the others move.
  const below = (item.offsetParent?.clientHeight ?? 0) - item.offsetTop - item.offsetHeight
  if (spot.value === 'top') item.style.insetBlockStart = `${item.offsetTop}px`
  else item.style.insetBlockEnd = `${below}px`
  item.setAttribute('inert', '')
}
</script>

<template>
  <Teleport :to="modal ?? 'body'" :disabled="!modal">
    <div
      ref="host"
      class="ui-toast"
      :popover="preview ? undefined : 'manual'"
      :data-preview="preview ? '' : undefined"
      :data-spot="spot"
      :data-modal="modal ? '' : undefined"
      :data-all="all || undefined"
      role="region"
      :aria-label="t('ui.notifications')"
      @pointerenter="onPointerenter"
      @pointerleave="onPointerleave"
      @focusin="onFocusin"
      @focusout="nextTick(count)"
      @keydown.esc="onEscape"
    >
      <Transition name="ui-toast" @before-leave="pin">
        <div v-if="more > 0" class="ui-toast__more">
          <Button variant="ghost" size="sm" :aria-expanded="all" @click="all = !all">
            <template #icon><Icon name="chevron-up" size="sm" class="ui-toast__chevron" /></template>{{ t('ui.andMore', { n: more }) }}
          </Button>
          <Button variant="ghost" size="sm" @click="closeAll">{{ t('ui.toastsClose') }}</Button>
        </div>
      </Transition>
      <TransitionGroup tag="div" name="ui-toast" class="ui-toast__list" @before-leave="pin" @after-leave="lower">
        <div
          v-for="item in shown"
          :key="item.id"
          class="ui-toast__item"
          :data-toast="item.id"
          :data-variant="item.variant"
          role="group"
          :aria-labelledby="`${id}-${item.id}`"
          :aria-busy="item.busy || undefined"
          @pointerdown="onPointerdown(item, $event)"
        >
          <span v-if="item.busy || marks[item.variant]" class="ui-toast__mark ui-swap">
            <Transition name="ui-swap">
              <Icon v-if="item.busy" key="busy" name="loader-circle" busy />
              <Icon v-else :key="item.variant" :name="marks[item.variant]!" class="ui-toast__sign" />
            </Transition>
          </span>
          <div class="ui-toast__body">
            <div :key="item.turn" class="ui-toast__text" :data-again="item.again || undefined">
              <p :id="`${id}-${item.id}`" class="ui-toast__message">{{ item.message }}</p>
              <p v-if="item.detail" class="ui-toast__detail">{{ item.detail }}</p>
              <!-- The second "Link copied" says nothing new; the second refusal does. -->
              <p v-if="item.times > 1 && (item.variant === 'danger' || item.variant === 'warning')" class="ui-toast__detail">{{ t('ui.toastTimes', { n: item.times }) }}</p>
            </div>
            <Button v-if="item.action" size="sm" @click="run(item, $event)">{{ item.action.label }}</Button>
          </div>
          <Button variant="ghost" size="sm" class="ui-toast__close" :label="t('ui.close')" @click="presses($event) && close(item, $event)">
            <template #icon><Icon name="x" /></template>
          </Button>
        </div>
      </TransitionGroup>
    </div>
    <template v-if="!preview">
      <div v-for="urgent in [false, true]" :key="String(urgent)" class="ui-visually-hidden" :role="urgent ? 'alert' : 'status'">
        <p v-for="line in lines.filter((one) => one.urgent === urgent)" :key="line.turn">{{ line.text }}</p>
      </div>
    </template>
  </Teleport>
</template>

<style scoped>
/* In the top layer: over menus, panels and dialogs, whatever box the application puts it in. The rules
   of the browser for a popover (ground, border, middle of the screen) are taken back. */
.ui-toast {
  --_gap: var(--ui-space-4);
  /* What stands at the bottom: the phone bar, a bar that floats, or the keyboard over both. */
  --_below: max(max(0px, var(--ui-sticky-bottom, 0px)) + max(var(--ui-toast-lift, 0px), var(--ui-toast-bar, 0px)), var(--ui-keyboard, 0px));
  position: fixed;
  inset-block: auto var(--_gap);
  inset-inline: auto calc(var(--_gap) + var(--ui-toast-dock, 0px));
  z-index: var(--ui-z-toast);
  display: flex;
  flex-direction: column;
  width: min(24rem, calc(100% - 2 * var(--_gap) - var(--ui-toast-dock, 0px)));
  height: auto;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: visible;
  background: none;
  color: var(--ui-ink);
  font-size: var(--ui-text-sm);
  text-align: start;
  pointer-events: none;
  /* It makes room for a bar in the same time as the bar comes. */
  translate: 0 calc(-1 * var(--_below));
  transition: translate var(--ui-duration) var(--ui-ease-out);
}
.ui-toast[popover]:not(:popover-open) { display: none; }
.ui-toast[data-preview] { position: static; width: min(24rem, 100%); translate: none; pointer-events: auto; }

/* In a dialog: where its panel leaves room, else on the panel above its buttons. */
.ui-toast[data-modal] { --_below: var(--ui-keyboard, 0px); --ui-toast-dock: 0px; }
.ui-toast[data-spot="start"] { inset-inline: var(--_gap) auto; }
.ui-toast[data-spot="top"] { --_below: 0px; inset-block: max(var(--_gap), env(safe-area-inset-top, 0px)) auto; flex-direction: column-reverse; }
.ui-toast[data-spot="over"] { --_below: max(var(--ui-toast-over, 0px), var(--ui-keyboard, 0px)); }

.ui-toast__list { position: relative; display: flex; flex-direction: column; gap: var(--ui-space-2); }
.ui-toast__item, .ui-toast__more {
  background: var(--ui-raised);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
  pointer-events: auto;
}
.ui-toast__item {
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-2);
  padding-block: var(--ui-space-2);
  padding-inline: var(--ui-space-4) var(--ui-space-2);
  touch-action: pan-y;
  overflow-wrap: anywhere;
}
/* Mark, words and X stand on the first line, which is as high as a small Button. */
.ui-toast__mark { height: var(--ui-control-h-sm); margin-inline: calc(-1 * var(--ui-space-1)) var(--ui-space-1); color: var(--ui-muted); }
.ui-toast__sign { fill: var(--_tone); stroke: var(--ui-raised); }
.ui-toast__item[data-variant="success"] { --_tone: var(--ui-success); }
.ui-toast__item[data-variant="warning"] { --_tone: var(--ui-warning); }
.ui-toast__item[data-variant="danger"] { --_tone: var(--ui-danger); }
/* The action stands under the words where one line does not hold both. */
.ui-toast__body { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--ui-space-1) var(--ui-space-3); }
.ui-toast__text { flex: 1 1 auto; max-width: 100%; min-width: 0; padding-block: calc((var(--ui-control-h-sm) - 1lh) / 2); }
.ui-toast__text[data-again] { animation: ui-toast-said var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-toast-said { from { opacity: 0; } }
.ui-toast__message { font-weight: var(--ui-weight-medium); }
.ui-toast__detail { color: var(--ui-muted); }
/* What can be pressed is no smaller than the words beside it. */
:is(.ui-toast__body, .ui-toast__more) > .ui-button { font-size: inherit; }

.ui-toast__more { display: flex; justify-content: space-between; margin-block-end: var(--ui-space-2); padding: var(--ui-space-1); }
.ui-toast__chevron { transition: rotate var(--ui-duration) var(--ui-ease-out); }
/* It points to where the others appear. */
.ui-toast[data-spot="top"] .ui-toast__chevron, [aria-expanded="true"] > .ui-toast__chevron { rotate: 180deg; }
.ui-toast[data-spot="top"] [aria-expanded="true"] > .ui-toast__chevron { rotate: none; }
.ui-toast[data-spot="top"] .ui-toast__more { margin-block: var(--ui-space-2) 0; }

/* In from its own edge, over the way of a small step; out at once. Moves of the others are written as
   transform by TransitionGroup, so the two never fight. */
.ui-toast__item, .ui-toast__more {
  transition: opacity var(--ui-duration) var(--ui-ease-out), translate var(--ui-duration) var(--ui-ease-out), transform var(--ui-duration-move) var(--ui-ease);
}
.ui-toast-enter-from { opacity: 0; translate: 0 var(--ui-travel-lg); }
.ui-toast[data-spot="top"] .ui-toast-enter-from { translate: 0 calc(-1 * var(--ui-travel-lg)); }
.ui-toast-leave-active {
  position: absolute;
  inset-inline: var(--_pad, 0px);
  transition-duration: var(--ui-duration-fast), var(--ui-duration-fast), var(--ui-duration-move);
}
.ui-toast-leave-to { opacity: 0; }
/* Pushed away: on from where the finger let go. */
.ui-toast__item[data-gone="right"] { translate: calc(var(--ui-moves) * (100% + 2 * var(--_gap))) 0; }
.ui-toast__item[data-gone="left"] { translate: calc(var(--ui-moves) * (-100% - 2 * var(--_gap))) 0; }

/* All of them: as high as the screen lets them, then they scroll. The edge of the box is further out, so
   that it does not cut the shadows. */
.ui-toast[data-all] .ui-toast__list {
  --_pad: var(--ui-space-4);
  margin: calc(-1 * var(--_pad));
  margin-block-start: calc(-1 * var(--ui-space-2));
  padding: var(--ui-space-2) var(--_pad) var(--_pad);
  max-height: calc(100dvh - var(--_gap) - var(--_below) - var(--ui-control-h) - var(--ui-space-4));
  overflow-y: auto;
  overscroll-behavior: contain;
  pointer-events: auto;
}

/* What the page has at the bottom beside the phone bar, which tells its height itself
   (--ui-sticky-bottom). An ActionBar that lies over the page: one row, and a second for its words
   where it is narrow. The dock at the side: its field for writing is where toasts come. */
:global(:root:has(.ui-action-bar[data-over]:not(dialog *, [popover] *))) { --ui-toast-bar: calc(var(--ui-control-h) + 2 * var(--ui-space-3)); }
:global(:root:has(.ui-app-shell[data-whole]:not([data-size="phone"]):not([data-dock-collapsed]:not([data-size="wide"])) > .ui-app-shell__dock)) { --ui-toast-dock: var(--ui-dock-w); }
:global(:root:has(.ui-app-shell[data-whole][data-dock-collapsed]:not([data-size="wide"]) > .ui-app-shell__dock)) { --ui-toast-bar: var(--ui-control-h-lg); }
@media (max-width: 34rem) {
  :global(:root:has(.ui-action-bar[data-over] .ui-action-bar__lead:not(:empty)):not(:has(:is(dialog, [popover]) .ui-action-bar[data-over]))) { --ui-toast-bar: calc(var(--ui-control-h) + 2 * var(--ui-space-3) + 1.5rem + var(--ui-space-2)); }
}
@media (min-width: 48.0625rem) {
  :global(:root:has(.ui-action-bar[data-over]:not(dialog *, [popover] *))) { --ui-toast-bar: calc(var(--ui-control-h) + 3 * var(--ui-space-3)); }
}

@media print { .ui-toast:not([data-preview]) { display: none; } }
</style>
