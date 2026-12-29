<script setup lang="ts">
// Toast: the host for the queue in toast.ts. Mount it once, in the application's frame, then call
// toast() from anywhere. It stands above whatever else is at the bottom of the screen, moves into the
// dialog that is open, where it can still be pressed, and says its messages to a screen reader. F6 goes
// there and back. How one of them looks: ToastStrip.vue.
import { computed, nextTick, onBeforeUnmount, ref, shallowReactive, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { swipe } from '../swipe'
import { tempoOf } from '../tempo'
import ToastStrip from './ToastStrip.vue'
import { useClock } from './clock'
import { useReach } from './reach'
import { useRoom } from './room'
import { useStand } from './stand'
import { dismiss, hosts, onScreen, toastItem, toasts, type ToastItem, type ToastOptions } from './toast'
import { useVoice } from './voice'

const props = defineProps<{
  /** Renders these in the page flow instead of the queue, without timers. The X takes one away; after the last one all are back. Docs and previews only. */
  preview?: ToastOptions[] | undefined
}>()

const { t } = useI18n()
const id = useId()
const host = ref<HTMLElement | null>(null)

// Mounted twice, the later one speaks: every message stands there once.
const me = Symbol('toasts')
if (!props.preview) hosts.push(me)
onBeforeUnmount(() => { if (hosts.includes(me)) hosts.splice(hosts.indexOf(me), 1) })
const speaks = computed(() => hosts.at(-1) === me)
const queue = computed(() => (speaks.value ? [...toasts] : []))

/** The person asked for those that wait, too. */
const all = ref(false)
const { room, tall } = props.preview ? { room: ref(Infinity), tall: ref(false) } : useRoom(host, () => queue.value.length, all)
/** The ones of a preview that were closed. Another text in the same place is another one. */
const away = shallowReactive(new Set<string>())
const nameOf = ({ id: one, message }: ToastItem): string => `${one} ${message}`
const examples = computed(() => props.preview?.map((options, index) => toastItem(options, -1 - index)))
const shown = computed<readonly ToastItem[]>(() => examples.value?.filter((item) => !away.has(nameOf(item))) ?? (all.value ? queue.value : onScreen(queue.value, room.value)))
/** How many wait, or would. */
const more = computed(() => Math.max(0, queue.value.length - room.value))
watch(more, (now) => { if (now === 0) all.value = false })

const { count, onPointerenter, onPointerleave, hold } = useClock(host, computed(() => (props.preview ? [] : shown.value)), () => all.value)
const { modal, spot, moved, lower } = props.preview ? { modal: ref(null), spot: ref('end'), moved: ref(false), lower: () => undefined } : useStand(host, shown)
const lines = useVoice(queue)

/** The line over them goes with them, or it stands far off before the first one has come, and what was pressed is somewhere else. */
const head = ref<HTMLElement | null>(null)
let stood: number | undefined
watch(shown, () => { stood = head.value?.getBoundingClientRect().top }, { flush: 'pre' })
watch(shown, () => {
  const tempo = head.value && stood !== undefined && tempoOf(head.value)
  const way = tempo ? stood! - head.value!.getBoundingClientRect().top : 0
  if (tempo && Math.abs(way) > 1) head.value!.animate([{ translate: `0 ${way}px` }, { translate: '0 0' }], tempo)
}, { flush: 'post' })

// ---- A finger pushes it off the screen ----

function onPointerdown(item: ToastItem, event: PointerEvent): void {
  if (event.pointerType === 'mouse' || props.preview) return
  hold()
  const element = event.currentTarget as HTMLElement
  drop()
  drop = swipe(event, element, ['left', 'right'], (way) => {
    element.dataset['gone'] = way
    dismiss(item.id)
  })
  dragged = item
}
let dragged: ToastItem | undefined
let drop = (): void => undefined
// It says something else now, the export is ready: that is not what the finger pushes away.
watch(queue, (now) => { if (dragged && !now.includes(dragged)) drop() }, { flush: 'sync' })
onBeforeUnmount(() => drop())

// ---- Pressed: the action, the X, all of them ----

const { onFocusin, onEscape, goBack, handOn } = useReach(host, queue, shown, all, speaks)
function close(item: ToastItem, event: MouseEvent, acted = false): void {
  handOn(event, acted)
  if (!props.preview) return dismiss(item.id)
  away.add(nameOf(item))
  if (shown.value.length === 0) away.clear()
}
/**
 * A double click acts once: its second half is over the toast that slid or came into the place of the
 * first. What came after the last press, Redo where Undo stood, nobody has read half a second later.
 * Some phones report a double tap as two single ones: then its place tells.
 */
let last = { at: -Infinity, id: 0, x: 0, y: 0 }
function presses(item: ToastItem, { timeStamp: at, detail, clientX: x, clientY: y }: MouseEvent): boolean {
  const since = at - last.at
  const slid = item.id !== last.id && since < 350 && Math.hypot(x - last.x, y - last.y) < 24
  const second = detail > 0 && ((detail > 1 && since < 250) || slid || (item.since > last.at && since < 500))
  last = { at, id: item.id, x, y }
  return !second
}
function run(item: ToastItem, event: MouseEvent): void {
  // On its way out it can still be under the pointer.
  if (!presses(item, event) || (!props.preview && !toasts.includes(item))) return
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
      :data-moved="moved || undefined"
      :data-all="all || tall || undefined"
      role="region"
      :aria-label="t('ui.notifications')"
      @pointerenter="onPointerenter"
      @pointerleave="onPointerleave"
      @focusin="onFocusin($event), count()"
      @focusout="nextTick(count)"
      @keydown.esc="onEscape"
      @animationend.self="moved = false"
    >
      <Transition name="ui-toast" @before-leave="pin">
        <div v-if="more > 0" ref="head" class="ui-toast__more">
          <Button variant="ghost" size="sm" :aria-expanded="all" @click="all = !all">
            <template #icon><Icon name="chevron-up" class="ui-toast__chevron" /></template>{{ all ? t('ui.toastsFewer') : t('ui.andMore', { n: more }) }}
          </Button>
          <Button variant="ghost" size="sm" @click="closeAll">{{ t('ui.toastsClose') }}</Button>
        </div>
      </Transition>
      <TransitionGroup tag="div" name="ui-toast" class="ui-toast__list" @before-leave="pin" @after-leave="lower">
        <ToastStrip
          v-for="item in shown" :id="`${id}-${item.id}`" :key="item.id" :item="item"
          @pointerdown="onPointerdown(item, $event)" @act="run(item, $event)" @close="presses(item, $event) && close(item, $event)"
        />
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
  /* What stands at the bottom: the phone bar, a bar that floats, or the keyboard over both; and the
     Buttons of a form that rest there (stand.ts). */
  --_below: calc(max(max(0px, var(--ui-sticky-bottom, 0px)) + max(var(--ui-toast-lift, 0px), var(--ui-toast-bar, 0px)), var(--ui-keyboard, 0px)) + var(--ui-toast-rest, 0px));
  position: fixed;
  inset-block: auto var(--_gap);
  inset-inline: auto calc(var(--_gap) + var(--ui-toast-dock, 0px));
  z-index: var(--ui-z-toast);
  display: flex;
  flex-direction: column;
  width: min(var(--ui-toast-w, 24rem), calc(100% - 2 * var(--_gap) - var(--ui-toast-dock, 0px)));
  container-type: inline-size;
  height: auto;
  /* As high as the screen lets them, less what stands at the bottom. What is higher scrolls: room.ts. */
  max-height: calc(100dvh - 2 * var(--_gap) - var(--_below));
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
  transition: translate var(--ui-duration-move) var(--ui-ease-out);
}
.ui-toast[popover]:not(:popover-open) { display: none; }
.ui-toast[data-preview] { position: static; width: min(24rem, 100%); max-height: none; translate: none; pointer-events: auto; }
.ui-toast[data-preview] .ui-toast__item { box-shadow: none; }

/* In a dialog: where its panel leaves room, else on the panel above its buttons. */
.ui-toast[data-modal] { --_below: var(--ui-keyboard, 0px); --ui-toast-dock: 0px; --ui-toast-w: 24rem; }
.ui-toast[data-spot="start"] { inset-inline: var(--_gap) auto; }
.ui-toast[data-spot="top"] { --_below: 0px; inset-block: max(var(--_gap), env(safe-area-inset-top, 0px)) auto; flex-direction: column-reverse; }
.ui-toast[data-spot="over"] { --_gap: var(--ui-card-p); --_below: max(var(--ui-toast-over, 0px), var(--ui-keyboard, 0px)); inset-inline: auto calc(var(--ui-toast-side, 0px) + var(--_gap)); }
/* A panel opened or closed: it is the same toast, in another place. */
.ui-toast[data-moved] { animation: ui-toast-moved var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-toast-moved { from { opacity: 0; } }

.ui-toast__list { position: relative; flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; gap: var(--ui-space-2); }
.ui-toast__item, .ui-toast__more {
  /* The board of a Banner in a look that has one, for it is the application that speaks here, too. */
  color-scheme: var(--ui-banner-scheme);
  --_board: color-mix(in srgb, var(--ui-banner-ground) calc(100% * var(--ui-banner-lit)), var(--ui-raised));
  background: var(--_board);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
  pointer-events: auto;
}
/* Its mark, its words and its way out stand under those of the toasts; the mark of a small Button is a
   small one. */
/* Over them, for they come out from under it. */
.ui-toast__more { position: relative; z-index: 1; --_half: calc((var(--ui-icon-md) - var(--ui-icon-sm)) / 2); flex: none; display: flex; flex-wrap: wrap; justify-content: space-between; margin-block-end: var(--ui-space-2); padding-block: var(--ui-space-1); }
.ui-toast__more > .ui-button { gap: calc(var(--ui-space-3) + var(--_half)); padding-inline: calc(var(--ui-space-3) + var(--_half) - var(--ui-border-width)); font-size: inherit; }
.ui-toast__more > .ui-button:last-child { padding-inline-end: calc(var(--ui-space-2) + (var(--ui-control-h-sm) - var(--ui-icon-sm)) / 2 - var(--ui-border-width)); }
@container (max-width: 14rem) { .ui-toast__more > .ui-button { gap: var(--ui-space-1); } }
.ui-toast__chevron { transition: rotate var(--ui-duration) var(--ui-ease-out); }
/* It points to where the others appear. */
.ui-toast[data-spot="top"] .ui-toast__chevron, [aria-expanded="true"] > .ui-toast__chevron { rotate: 180deg; }
.ui-toast[data-spot="top"] [aria-expanded="true"] > .ui-toast__chevron { rotate: none; }
.ui-toast[data-spot="top"] .ui-toast__more { margin-block: var(--ui-space-2) 0; }

/* In from its own edge, over the way of a small step; out at once. Moves of the others are written as
   transform by TransitionGroup, so the two never fight. Their time belongs to that class alone: when one
   goes and the next comes at once (Undo), the group ends the first move by taking the class off. One that
   ran on would be measured on its way, and the toast would jump there and back. */
.ui-toast__item, .ui-toast__more { transition: opacity var(--_time) var(--ui-ease-out), translate var(--_time) var(--ui-ease-out); --_time: var(--ui-duration); }
.ui-toast-move { transition: opacity var(--_time) var(--ui-ease-out), translate var(--_time) var(--ui-ease-out), transform var(--ui-duration-move) var(--ui-ease); }
.ui-toast-enter-from { opacity: 0; translate: 0 var(--ui-travel-lg); }
.ui-toast[data-spot="top"] .ui-toast-enter-from { translate: 0 calc(-1 * var(--ui-travel-lg)); }
.ui-toast-leave-active { --_time: var(--ui-duration-fast); position: absolute; inset-inline: var(--_pad, 0px); }
.ui-toast-leave-to { opacity: 0; }
/* Pushed away: on from where the finger let go. */
.ui-toast__item[data-gone="right"] { translate: calc(var(--ui-moves) * (100% + 2 * var(--_gap))) 0; }
.ui-toast__item[data-gone="left"] { translate: calc(var(--ui-moves) * (-100% - 2 * var(--_gap))) 0; }

/* All of them, or a single one that is too long: they scroll. The edge of the box is further out, so
   that it does not cut the shadows. */
.ui-toast[data-all] .ui-toast__list {
  --_pad: var(--ui-space-4);
  margin: calc(-1 * var(--_pad));
  margin-block-start: calc(-1 * var(--ui-space-2));
  padding: var(--ui-space-2) var(--_pad) var(--_pad);
  overflow-y: auto;
  overscroll-behavior: contain;
  pointer-events: auto;
}

/* What the page has at the bottom beside the phone bar, which tells its height itself
   (--ui-sticky-bottom). An ActionBar that lies over the page: one row, and a second for its words
   where it is narrow. The dock at the side: its field for writing is where toasts come. */
:global(:root:has(.ui-action-bar[data-over]:not(dialog *, [popover] *))) { --ui-toast-bar: calc(var(--ui-control-h) + 2 * var(--ui-space-3)); }
:global(:root:has(.ui-app-shell[data-whole]:not([data-dock-over]) > .ui-app-shell__dock)) { --ui-toast-dock: var(--ui-dock-w); }
:global(:root:has(.ui-app-shell[data-whole][data-dock-collapsed][data-dock-over] > .ui-app-shell__dock)) { --ui-toast-bar: var(--ui-control-h-lg); }
@media (max-width: 34rem) {
  :global(:root:has(.ui-action-bar[data-over] .ui-action-bar__lead:not(:empty)):not(:has(:is(dialog, [popover]) .ui-action-bar[data-over]))) { --ui-toast-bar: calc(var(--ui-control-h) + 2 * var(--ui-space-3) + 1.5rem + var(--ui-space-2)); }
}
@media (min-width: 48.0625rem) {
  :global(:root:has(.ui-action-bar[data-over]:not(dialog *, [popover] *))) { --ui-toast-bar: calc(var(--ui-control-h) + 3 * var(--ui-space-3)); }
}

@media print { .ui-toast:not([data-preview]) { display: none; } }
</style>
