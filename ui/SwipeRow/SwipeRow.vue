<script setup lang="ts">
// SwipeRow: a row of a list that a finger pulls aside to be done with it, or to keep it for later. The same
// two actions are Buttons at the end of the row: under a mouse or with the keys, and after "..." on a phone.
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

const mirrored = (): boolean => getComputedStyle(face.value!).direction === 'rtl'
const turned = (side: Side): Side => (mirrored() ? (side === 'left' ? 'right' : 'left') : side)

// The state of a pull stands on the element itself: it changes with the finger, and in the moment the row
// is taken out of the list, when Vue draws it no more.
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
  swipe(event, face.value!, actions.value.map(({ side }) => turned(side)), (way) => void act(turned(way as Side), true), (way, far) => void show(way, far))
}

/** `pulled`: by a finger, so it leaves the way it was going, and its ground says what was done. A Button only takes it away. */
async function act(side: Side, pulled = false): Promise<void> {
  if (busy.value || !row.value) return
  const { dataset } = row.value
  const goOn = focusOn(side)
  busy.value = side
  if (pulled) Object.assign(dataset, { side, far: 'true', gone: '' })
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
    if (now !== before) now?.closest('.ui-swipe-row')?.querySelector<HTMLElement>(`.ui-swipe-row__action[data-side="${side}"]`)?.focus()
  }
}

/** The next row comes up under the pointer: the second half of a double click is not for it. */
const press = (event: MouseEvent, side: Side): void => {
  if (event.detail < 2) void act(side)
}

// ---- The Buttons at the end of the row, on a phone ----

function onFocusin(event: FocusEvent): void {
  // With the keys or a screen reader the Buttons are reached one after the other: they come out for it.
  if (!matchMedia('(hover: hover)').matches && (event.target as Element).matches('.ui-swipe-row__action:focus-visible')) open.value = true
}
const onFocusout = (event: FocusEvent): void => {
  if (event.relatedTarget !== null && !row.value?.contains(event.relatedTarget as Node)) putAway()
}
/** Not while one of them waits for its answer. */
const putAway = (): void => {
  if (!busy.value) open.value = false
}
/** A press on the row while its Buttons are out puts them away and opens nothing; by key or a screen reader the link is meant. */
function onClick(event: MouseEvent): void {
  if (!open.value || (event.target as Element).closest('.ui-swipe-row__end')) return
  if (event.detail === 0) return void (open.value = false)
  event.preventDefault()
  event.stopPropagation()
  open.value = false
}
const outside = (event: PointerEvent): void => {
  if (!row.value?.contains(event.target as Node)) putAway()
}
function onEscape(event: KeyboardEvent): void {
  if (!open.value || busy.value) return
  event.stopPropagation()
  open.value = false
  row.value?.querySelector<HTMLElement>('[data-swipe-more]')?.focus()
}
onMounted(() => window.addEventListener('pointerdown', outside, true))
onBeforeUnmount(() => {
  here = false
  window.removeEventListener('pointerdown', outside, true)
})
</script>

<template>
  <li ref="row" class="ui-swipe-row" :data-open="open || undefined" :style="{ '--_n': actions.length }" @focusin="onFocusin" @focusout="onFocusout" @keydown.esc="onEscape">
    <template v-for="{ side, label: word, icon, tone } in actions" :key="side">
      <span class="ui-swipe-row__ground" :data-for="side" :data-tone="tone" aria-hidden="true">
        <span class="ui-swipe-row__sign"><Icon :name="icon" /><Icon v-if="busy === side" name="loader-circle" busy /></span><span class="ui-swipe-row__says">{{ word }}</span>
      </span>
    </template>
    <div ref="face" class="ui-swipe-row__face" @pointerdown="onPointerdown" @click.capture="onClick">
      <div class="ui-swipe-row__content"><slot /></div>
      <div class="ui-swipe-row__end">
        <div class="ui-swipe-row__last">
          <div v-if="slots.end" class="ui-swipe-row__when"><slot name="end" /></div>
          <Button v-if="actions.length > 0" variant="ghost" size="sm" class="ui-swipe-row__more" :label="t('ui.actionsFor', { row: label })" :aria-expanded="open" data-swipe-more @click="open ? putAway() : (open = true)"><template #icon><Icon name="ellipsis" /></template></Button>
        </div>
        <div v-if="actions.length > 0" class="ui-swipe-row__actions" role="group" :aria-label="t('ui.actionsFor', { row: label })">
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
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-height: var(--ui-touch-min);
  padding: var(--ui-space-3);
  touch-action: pan-y;
  transition: translate var(--ui-duration-move) var(--ui-ease);
}
:is([data-side], [data-gone]) > .ui-swipe-row__face { background: var(--ui-swipe-row-ground, var(--ui-surface)); }
[data-gone][data-side="right"] > .ui-swipe-row__face { translate: calc(var(--_side) * 100%) 0; }
[data-gone][data-side="left"] > .ui-swipe-row__face { translate: calc(var(--_side) * -100%) 0; }
.ui-swipe-row__content { flex: 1; min-width: 0; }
/* On a phone the time and "..." stand one above the other: the words get the width. */
.ui-swipe-row__end { display: flex; flex: none; align-self: stretch; }
.ui-swipe-row__last { display: flex; flex-direction: column; align-items: flex-end; justify-content: center; transition: translate var(--ui-duration-move) var(--ui-ease); }
.ui-swipe-row__last:has(> .ui-swipe-row__when) { justify-content: space-between; }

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

/* On a phone "..." makes room for them at the end of the row: whom it is about stays in sight. */
.ui-swipe-row__actions { --_w: 5rem; position: absolute; inset-block: 0; inset-inline-end: 0; display: flex; opacity: 0; pointer-events: none; transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
[data-open] .ui-swipe-row__actions { opacity: 1; pointer-events: auto; }
[data-open] .ui-swipe-row__last { translate: calc(var(--_side) * var(--_n) * -5rem) 0; }
/* What they cover of the words fades out before it. */
[data-open] .ui-swipe-row__content { mask-image: linear-gradient(calc(var(--_side) * 90deg), black calc(100% - var(--_n) * 5rem - var(--ui-space-6)), transparent calc(100% - var(--_n) * 5rem)); }
.ui-swipe-row__action.ui-button { flex-direction: column; gap: var(--ui-space-1); width: var(--_w); height: 100%; padding: 0 var(--ui-space-1); border-radius: 0; }
/* The word breaks before it leaves its Button, and the ring is seen on every ground. */
.ui-swipe-row__word { max-width: 100%; line-height: var(--ui-leading-tight); overflow-wrap: anywhere; text-align: center; white-space: normal; hyphens: auto; }
.ui-swipe-row__action.ui-button:focus-visible { outline-color: currentColor; outline-offset: calc(-1 * var(--ui-space-1)); }
.ui-swipe-row__action[data-tone="primary"].ui-button { background: var(--ui-primary); color: var(--ui-on-primary); }
.ui-swipe-row__action[data-tone="danger"].ui-button { background: var(--ui-danger-fill); color: var(--ui-on-danger-fill); }
.ui-swipe-row__action[data-tone="neutral"].ui-button { background: var(--ui-muted); color: var(--ui-surface); }
.ui-swipe-row__more { margin: calc(-1 * var(--ui-space-2)); }

/* Under a mouse they stand where the time was, with their words where the row has room for them. */
@media (hover: hover) {
  .ui-swipe-row__more { display: none; }
  .ui-swipe-row__end { display: grid; }
  .ui-swipe-row__end > * { grid-area: 1 / 1; justify-self: end; }
  .ui-swipe-row__when { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
  .ui-swipe-row__actions { position: static; align-self: center; margin-block: calc(-1 * var(--ui-space-2)); margin-inline-end: calc(-1 * var(--ui-space-1)); }
  .ui-swipe-row__action.ui-button { flex-direction: row; gap: var(--ui-space-2); width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; border-radius: var(--ui-radius-button); }
  .ui-swipe-row__action.ui-button:focus-visible { outline-color: var(--ui-focus); outline-offset: -2px; }
  .ui-swipe-row__action[data-tone].ui-button { background: none; color: var(--ui-ink-2); }
  .ui-swipe-row__action[data-tone].ui-button:hover { background: var(--ui-surface-3); color: var(--ui-ink); }
  .ui-swipe-row__action[data-tone="danger"].ui-button:hover { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
  .ui-swipe-row__word { display: none; }
  .ui-swipe-row:is(:hover, :has(.ui-swipe-row__action:focus-visible), :has([aria-busy="true"])) .ui-swipe-row__actions { opacity: 1; pointer-events: auto; }
  .ui-swipe-row:is(:hover, :has(.ui-swipe-row__action:focus-visible), :has([aria-busy="true"])) .ui-swipe-row__when { opacity: 0; }
  @container ui-swipe-row (min-width: 30rem) {
    .ui-swipe-row__action.ui-button { width: auto; padding-inline: var(--ui-space-2); }
    .ui-swipe-row__word { display: inline; white-space: nowrap; }
    /* It says the word that stands there. */
    .ui-swipe-row__action > :deep(.ui-tooltip) { display: none; }
  }
}
</style>
