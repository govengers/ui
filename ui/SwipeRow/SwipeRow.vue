<script lang="ts">
/** When the last action was pressed by hand, in any row. */
let pressed = -Infinity
</script>

<script setup lang="ts">
// SwipeRow: a row of a list that a finger pulls aside to be done with it, or to keep it for later. The same
// two actions are Buttons: at the end of the row under a mouse or with the keys, on a line below it after "..." on a phone.
// What was done is done at once; a row that is still in the list afterwards comes back.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import { swipe, type Way } from '../swipe'

export interface SwipeAction {
  /** One word: "Done". */
  label: string
  icon: IconName
  /** The ground it shows once it is pulled far enough: `primary` is what one mostly does, `danger` cannot be undone. */
  tone?: 'primary' | 'neutral' | 'danger' | undefined
  /** The livewire call name, rendered as `data-action`. */
  action?: string | undefined
  /** Takes the row out of the list. A promise is waited for: the row comes back when it is still there then. */
  run: () => unknown
}
type Side = 'right' | 'left'

const props = defineProps<{
  /** What the row is about: "Seun Adeyi". It completes the name of its actions. */
  label: string
  /** Pulled to the right: done with it. Mirrored where one reads from right to left. */
  right?: SwipeAction | undefined
  /** Pulled to the left: later, or no. */
  left?: SwipeAction | undefined
}>()
/** `run` was refused or failed: the row is back, and the page says why. */
const emit = defineEmits<{ refused: [failure: unknown, side: Side] }>()
const slots = defineSlots<{
  default: () => unknown
  /** The end of the row, a time or a count: it gives way to the Buttons under a mouse. */
  end?: () => unknown
}>()

const { t } = useI18n()
const row = ref<HTMLElement | null>(null)
const face = ref<HTMLElement | null>(null)
const open = ref(false)
/** In the order they are pulled out on a phone: the one most used is nearest to the thumb. */
const actions = computed(() => (['left', 'right'] as const).flatMap((side) => (props[side] ? [{ side, ...props[side], tone: props[side].tone ?? (side === 'right' ? 'primary' as const : 'neutral' as const) }] : [])))
/** This one was asked for and is not answered yet. */
const busy = ref<Side>()
let here = true
let endPull: (() => void) | undefined

/** False when the row has gone while the finger was on it: then nothing follows from the pull. */
const mirrored = (): boolean => face.value !== null && getComputedStyle(face.value).direction === 'rtl'
const turned = (side: Side): Side => (mirrored() ? (side === 'left' ? 'right' : 'left') : side)

// The state of a pull stands on the element itself: it changes with the finger, and in the moment the row
// is taken out of the list, when Vue draws it no more.
/** So far it has to go until the sign and the word of an action are in sight, at most over half the row. */
function wordOf(way: Way): number {
  const ground = row.value!.querySelector<HTMLElement>(`.ui-swipe-row__ground[data-for="${turned(way as Side)}"]`)!
  const { left, right, width } = ground.getBoundingClientRect()
  const [sign, says] = [...ground.children].map((part) => part.getBoundingClientRect())
  const padding = 2 * parseFloat(getComputedStyle(ground).paddingInlineStart)
  return Math.min(Math.max(sign!.right, says!.right, left) - Math.min(sign!.left, says!.left, right) + padding, width * 0.6)
}

/** Which action shows its ground, and whether it is far enough. Going back, the ground stays until the row lies on it again. */
async function show(way: Way | undefined, far: boolean): Promise<void> {
  // Somebody else has settled it while the finger was on it.
  if (!row.value) return
  const { dataset } = row.value
  dataset['far'] = String(far)
  if (way !== undefined) return void (dataset['side'] = turned(way as Side))
  await nextTick()
  await Promise.allSettled((face.value?.getAnimations?.() ?? []).map(({ finished }) => finished))
  if (dataset['gone'] === undefined && face.value?.dataset['swiping'] === undefined) delete dataset['side']
}

function onPointerdown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' || open.value || busy.value) return
  endPull = swipe(event, face.value!, actions.value.map(({ side }) => turned(side)), (way) => void act(turned(way as Side), true), (way, far) => void show(way, far), wordOf)
}

/** `pulled`: by a finger, so it leaves the way it was going, and its ground says what was done. A Button only takes it away. */
async function act(side: Side, pulled = false): Promise<void> {
  if (busy.value || !row.value) return
  const { dataset } = row.value
  const goOn = focusOn(side)
  busy.value = side
  if (pulled) {
    Object.assign(dataset, { side, far: 'true', gone: '' })
    // Out of sight it is out of reach, until it is back.
    face.value!.inert = true
  }
  try {
    const answer = props[side]?.run()
    void nextTick(() => goOn())
    await answer
  } catch (failure) {
    emit('refused', failure, side)
  } finally {
    await nextTick()
    // Pressed in a row that lies open it stays so until the answer, or nothing would say that it is asked for.
    open.value = false
    busy.value = undefined
    if (here && pulled) {
      delete dataset['gone']
      face.value!.inert = false
      void show(undefined, false)
    }
    await nextTick()
    goOn(true)
  }
}

/** Where the focus goes with the row: to the same action of the next one, however many links stand before it there. `answered`: a push may still take the row away. */
function focusOn(side: Side): (answered?: boolean) => void {
  const from = document.activeElement
  const back = rememberFocus()
  if (!from?.matches('.ui-swipe-row__action')) return back
  return (answered = false) => {
    if (!answered && from.isConnected && !from.closest('[inert]')) return
    const before = document.activeElement
    back()
    const now = document.activeElement
    if (now === before) return
    const next = now?.closest('.ui-swipe-row')
    const same = next?.querySelector<HTMLElement>(`.ui-swipe-row__action[data-side="${side}"]`)
    same?.focus()
    // Put away they take no focus: then the way to them.
    if (document.activeElement !== same) next?.querySelector<HTMLElement>('[data-swipe-more]')?.focus()
  }
}

/**
 * The next row comes up under the pointer: the second half of a double click is not for it. By the time between them, not by
 * `detail`: whoever works a list off with one press after the other means each of them. The keys have a `detail` of 0.
 */
function press({ detail, timeStamp }: MouseEvent, side: Side): void {
  const half = detail > 0 && timeStamp - pressed < 350
  if (detail > 0) pressed = timeStamp
  if (!half) void act(side)
}

// ---- The line below the row, on a phone ----

/** Not while one of them waits for its answer. */
const putAway = (): void => {
  if (!busy.value) open.value = false
}
/** With the click, not when the finger comes down: the rows below move up, and it would land on another one. */
const outside = (event: MouseEvent): void => {
  if (!row.value?.contains(event.target as Node)) putAway()
}
function onEscape(event: KeyboardEvent): void {
  if (!open.value || busy.value) return
  event.stopPropagation()
  open.value = false
  row.value?.querySelector<HTMLElement>('[data-swipe-more]')?.focus()
}
onMounted(() => window.addEventListener('click', outside, true))
onBeforeUnmount(() => {
  here = false
  endPull?.()
  window.removeEventListener('click', outside, true)
})
</script>

<template>
  <li ref="row" class="ui-swipe-row" :data-open="open || undefined" @keydown.esc="onEscape">
    <template v-for="{ side, label: word, icon, tone } in actions" :key="side">
      <span class="ui-swipe-row__ground" :data-for="side" :data-tone="tone" aria-hidden="true">
        <span class="ui-swipe-row__sign"><Icon :name="icon" /><Icon v-if="busy === side" name="loader-circle" busy /></span><span class="ui-swipe-row__says">{{ word }}</span>
      </span>
    </template>
    <div ref="face" class="ui-swipe-row__face" @pointerdown="onPointerdown">
      <div class="ui-swipe-row__content"><slot /></div>
      <div v-if="slots.end || actions.length > 0" class="ui-swipe-row__end">
        <div v-if="slots.end" class="ui-swipe-row__when"><slot name="end" /></div>
        <Button v-if="actions.length > 0" variant="ghost" size="sm" class="ui-swipe-row__more" :label="t('ui.actionsFor', { row: label })" :aria-expanded="open" data-swipe-more @click="open ? putAway() : (open = true)"><template #icon><Icon name="ellipsis" /></template></Button>
      </div>
      <div v-if="actions.length > 0" class="ui-swipe-row__actions" role="group" :aria-label="t('ui.actionsFor', { row: label })">
        <div class="ui-swipe-row__line">
          <Button v-for="{ side, label: word, icon, tone, action } in actions" :key="side" variant="ghost" size="sm" class="ui-swipe-row__action" :data-side="side" :data-tone="tone" :data-action="action" :label="word" :loading="busy === side" :disabled="busy !== undefined && busy !== side" @click="press($event, side)">
            <template #icon><Icon :name="icon" /><span class="ui-swipe-row__word" aria-hidden="true">{{ word }}</span></template>
          </Button>
        </div>
      </div>
    </div>
  </li>
</template>

<style scoped>
.ui-swipe-row { --_side: 1; position: relative; width: 100%; list-style: none; container: ui-swipe-row / inline-size; }
[dir="rtl"] .ui-swipe-row { --_side: -1; }
/* Only while something is aside: at rest nothing cuts the ring of what has the focus. */
.ui-swipe-row:is([data-side], [data-gone]) { overflow: clip; }

/* What moves. It has a ground of its own only then: at rest the one of the page shows. */
.ui-swipe-row__face {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--ui-space-2);
  min-height: var(--ui-touch-min);
  padding: var(--ui-space-3);
  touch-action: pan-y pinch-zoom;
  transition: translate var(--ui-duration-move) var(--ui-ease);
}
/* So has one that comes up over another one that is just going. */
:is([data-side], [data-gone], .ui-list-move) > .ui-swipe-row__face { background: var(--ui-swipe-row-ground, var(--ui-surface)); }
[data-gone][data-side="right"] > .ui-swipe-row__face { translate: calc(var(--_side) * 100%) 0; }
[data-gone][data-side="left"] > .ui-swipe-row__face { translate: calc(var(--_side) * -100%) 0; }
.ui-swipe-row__content { min-width: 0; overflow-wrap: anywhere; }
/* On a phone the time and "..." stand one above the other: the words get the width. */
.ui-swipe-row__end { grid-area: 1 / 2; display: flex; max-width: 40cqi; overflow-wrap: anywhere; flex-direction: column; align-items: flex-end; align-self: stretch; justify-content: center; }
.ui-swipe-row__end:has(> .ui-swipe-row__when) { justify-content: space-between; }

/* What it says while it is pulled: a quiet sign until it is far enough, then its colour and its word. A word
   that comes earlier is cut in two by the row. */
.ui-swipe-row__ground {
  position: absolute;
  inset: 0;
  display: flex;
  visibility: hidden;
  align-items: center;
  gap: var(--ui-space-2);
  padding-inline: var(--ui-space-4);
  background: var(--ui-surface-2);
  color: var(--ui-ink-2);
  font-size: var(--ui-text-sm);
  font-weight: var(--ui-weight-medium);
  transition: background-color var(--ui-duration-fast) var(--ui-ease), color var(--ui-duration-fast) var(--ui-ease);
}
/* It ends before the other corner of the list, where a rounded edge would let it shine through. */
.ui-swipe-row__ground[data-for="right"] { inset-inline-end: var(--ui-radius-card); }
.ui-swipe-row__ground[data-for="left"] { flex-direction: row-reverse; inset-inline-start: var(--ui-radius-card); }
[data-gone] > .ui-swipe-row__ground[data-for] { inset-inline: 0; }
.ui-swipe-row__says { opacity: 0; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
[data-far="true"] > .ui-swipe-row__ground > .ui-swipe-row__says { opacity: 1; }
[data-side="right"] > .ui-swipe-row__ground[data-for="right"], [data-side="left"] > .ui-swipe-row__ground[data-for="left"] { visibility: visible; }
.ui-swipe-row__sign { display: grid; scale: calc(1 - var(--ui-motion) * 0.2); transition: scale var(--ui-duration) var(--ui-ease-out); }
.ui-swipe-row__sign > * { grid-area: 1 / 1; }
[data-far="true"] > .ui-swipe-row__ground > .ui-swipe-row__sign { scale: 1; }
/* The server is asked: only where that takes a moment, a turning ring takes the place of the sign. */
.ui-swipe-row__sign > :first-child:not(:only-child) { opacity: 0; transition: opacity 0s var(--ui-loading-delay); }
.ui-swipe-row__sign > :last-child:not(:only-child) { opacity: 1; transition: opacity 0s var(--ui-loading-delay); }
@starting-style { .ui-swipe-row__sign > :last-child:not(:only-child) { opacity: 0; } }
/* Pulled out it stays for a moment, so that one sees what was done, while the rows below come up over it. */
[data-gone].ui-list-leave-active { transition-delay: var(--ui-duration-fast); }
[data-far="true"] > .ui-swipe-row__ground[data-tone="primary"] { background: var(--ui-primary); color: var(--ui-on-primary); }
[data-far="true"] > .ui-swipe-row__ground[data-tone="danger"] { background: var(--ui-danger-fill); color: var(--ui-on-danger-fill); }
[data-far="true"] > .ui-swipe-row__ground[data-tone="neutral"] { background: var(--ui-muted); color: var(--ui-surface); }
@media (forced-colors: active) {
  [data-far="true"] > .ui-swipe-row__ground[data-tone] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
}

/* On a phone "..." opens a line for them below the row: no word of it is covered while one decides. Closed they are
   out of reach for the keys as well. */
.ui-swipe-row__actions { grid-column: 1 / -1; display: grid; grid-template-rows: 0fr; visibility: hidden; margin: 0 calc(-1 * var(--ui-space-1)); transition: grid-template-rows calc(var(--ui-moves) * var(--ui-duration)) var(--ui-ease); }
[data-open] .ui-swipe-row__actions { grid-template-rows: 1fr; visibility: visible; }
/* Room for the ring of the focus on every side. */
.ui-swipe-row__line { display: flex; justify-content: flex-end; gap: var(--ui-space-2); min-height: 0; padding: 0 var(--ui-space-1); overflow: clip; }
[data-open] .ui-swipe-row__line { padding-block: var(--ui-space-3) var(--ui-space-1); }
.ui-swipe-row__action.ui-button { flex: 0 1 12rem; gap: var(--ui-space-2); min-width: 0; height: auto; min-height: var(--ui-touch-min); padding: var(--ui-space-1) var(--ui-space-3); }
/* A long word breaks before it leaves its Button. */
.ui-swipe-row__word { min-width: 0; line-height: var(--ui-leading-tight); overflow-wrap: anywhere; white-space: normal; hyphens: auto; }
/* They say the word that stands there. */
.ui-swipe-row__action > :deep(.ui-tooltip) { display: none; }
.ui-swipe-row__action[data-tone="primary"].ui-button { background: var(--ui-primary); color: var(--ui-on-primary); }
.ui-swipe-row__action[data-tone="danger"].ui-button { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
.ui-swipe-row__action[data-tone="neutral"].ui-button { background: var(--ui-surface-2); color: var(--ui-ink); }
.ui-swipe-row__more { margin: calc(-1 * var(--ui-space-2)); }

/* Under a mouse they stand where the time was, with their words where the row has room for them. */
@media (hover: hover) {
  /* A laptop that is touched as well keeps the way for the finger. */
  @media not (any-pointer: coarse) { .ui-swipe-row__more { display: none; } }
  .ui-swipe-row__end { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__actions { grid-area: 1 / 2; z-index: 1; display: flex; justify-self: end; max-width: 40cqi; margin-block: calc(-1 * var(--ui-space-2)); margin-inline: 0 calc(-1 * var(--ui-space-1)); visibility: visible; opacity: 0; pointer-events: none; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__line { gap: 0; padding: 0; overflow: visible; }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__action.ui-button { flex: none; width: var(--ui-control-h-sm); min-height: var(--ui-control-h-sm); padding: 0; background: none; color: var(--ui-ink-2); }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__action.ui-button:focus-visible { outline-offset: -2px; }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__action.ui-button:hover { background: var(--ui-surface-3); color: var(--ui-ink); }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__action[data-tone="danger"].ui-button:is(:hover, :focus-visible) { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__word { display: none; }
  .ui-swipe-row:not([data-open]) .ui-swipe-row__action > :deep(.ui-tooltip) { display: contents; }
  .ui-swipe-row:not([data-open]):is(:hover, :has(.ui-swipe-row__action:focus-visible), :has([aria-busy="true"])) .ui-swipe-row__actions { opacity: 1; pointer-events: auto; }
  .ui-swipe-row:has(.ui-swipe-row__actions):not([data-open]):is(:hover, :has(.ui-swipe-row__action:focus-visible), :has([aria-busy="true"])) .ui-swipe-row__end { opacity: 0; }
  /* Whoever is on "..." with the keys sees it. */
  .ui-swipe-row:not([data-open]):has(.ui-swipe-row__more:focus-visible) { .ui-swipe-row__end { opacity: 1; } .ui-swipe-row__actions { opacity: 0; pointer-events: none; } }
  /* With room for both the time stays: it says whether something can wait. */
  @container ui-swipe-row (min-width: 30rem) {
    .ui-swipe-row__face { grid-template-columns: minmax(0, 1fr) auto auto; }
    .ui-swipe-row__end { grid-column: 3; }
    .ui-swipe-row:has(.ui-swipe-row__actions):not([data-open]):is(:hover, :has(.ui-swipe-row__action:focus-visible), :has([aria-busy="true"])) .ui-swipe-row__end { opacity: 1; }
    .ui-swipe-row:not([data-open]) .ui-swipe-row__action.ui-button { flex: 0 1 auto; width: auto; padding-inline: var(--ui-space-2); }
    .ui-swipe-row:not([data-open]) .ui-swipe-row__word { display: inline; }
    .ui-swipe-row:not([data-open]) .ui-swipe-row__action > :deep(.ui-tooltip) { display: none; }
  }
}
</style>
