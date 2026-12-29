<script lang="ts">
/** The bubbles of those that stand open, the latest last. */
const stack: Readonly<Ref<HTMLElement | null>>[] = []
</script>

<script setup lang="ts">
// Spotlight: shows one thing on the page and says a sentence about it (D25). A ring around the target,
// the rest of the page dimmed, a bubble beside it that never covers it. Every press goes through to
// the real control; only the bubble takes input. The AgentCursor draws with it while it works: then
// the page stays bright and the agent's pointer travels with the ring. Placing it all is stage.ts.
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { openDialog, type DriveTarget } from '../agent/types'
import { controlsIn, goOnAt } from '../focus'
import { aroundNumbers } from '../format'
import type { Side } from './spotlight'
import { timing, useStage } from './stage'

const props = withDefaults(defineProps<{
  /** What to point at. `null` hides the spotlight, unless `open` says that the words stand alone. */
  target: DriveTarget | null
  text: string
  step?: number | undefined
  total?: number | undefined
  canBack?: boolean | undefined
  canNext?: boolean | undefined
  /** The primary button's words; ui.next without them. */
  nextLabel?: string | undefined
  /** The name of the X; ui.close without it. */
  closeLabel?: string | undefined
  /** False: no X, because the `actions` hold the way out. */
  closable?: boolean | undefined
  /** Shown without a target: a closing word in the middle of the page. */
  open?: boolean | undefined
  /** The side the bubble takes if it has room there. */
  placement?: Side | undefined
  /** What it says when the target does not come. */
  missingText?: string | undefined
  /** Somebody else acts here: the page stays bright, and the focus stays where it is. */
  acting?: boolean | undefined
  /** What is asked for goes over more of the page than the target, a card that is moved: the page stays bright, and the bubble stands at its edge. */
  wide?: boolean | undefined
  /** The agent's pointer lies on the target. */
  pointer?: boolean | undefined
  /** How fast ring and pointer travel; 1 is the look's own time. */
  speed?: number | undefined
}>(), { open: undefined, closable: true, speed: 1 })

const emit = defineEmits<{
  next: []
  back: []
  close: []
  /** The person used the target: pressed it, or gave the field a value. */
  acted: []
  /** The target is there, or has not come for 400 ms. */
  found: [there: boolean]
}>()

defineSlots<{
  /** Under the sentence: a picture, the keys that do the same. */
  default?: () => unknown
  /** In place of Back and Next. */
  actions?: () => unknown
}>()

const { t } = useI18n()
const textId = useId()
const layer = ref<HTMLElement | null>(null)
const ring = ref<HTMLElement | null>(null)
const light = ref<HTMLElement | null>(null)
const bubble = ref<HTMLElement | null>(null)
const pointerElement = ref<HTMLElement | null>(null)

const wanted = computed(() => props.open ?? props.target !== null)
/** On the page; a moment longer than wanted, for the way out. */
const shown = ref(wanted.value)
const missing = ref(false)
const pressed = ref(false)
/** The bubble has been seen since it was opened. */
let met = false
/** It can be read right now, and is not on its way to the next place: only then it takes the focus, a press or a key. */
const ready = ref(false)
/** What the bubble says. It changes while the bubble is out of sight. */
const words = ref({ text: props.text, step: props.step, total: props.total })
const swap = (): void => { words.value = { text: missing.value ? props.missingText ?? t('ui.notHereYet') : props.text, step: props.step, total: props.total } }

const stage = useStage({
  layer, ring, light, bubble, pointer: pointerElement, swap,
  target: () => props.target,
  side: () => props.placement,
  speed: () => props.speed,
  low: () => props.acting === true,
  edge: () => props.wide === true,
  others: () => stack.slice(0, stack.indexOf(bubble)).flatMap(({ value }) => value ?? []),
  found(there) {
    missing.value = !there
    if (there) last = stage.element()
    emit('found', there)
  },
  entered() {
    if (!wanted.value) return
    const first = !met
    met = ready.value = true
    void nextTick(() => {
      // Whoever shows it may have put the focus on the field they ask for, or on the button they ask about.
      const held = document.activeElement
      const given = held !== opener && held !== null && stage.element()?.contains(held)
      if (first && !props.acting && !given) focus()
      else takeUp()
    })
  },
  left: () => { ready.value = false },
})

/** A target by what it says, not by the object it came in: a page that renders again passes a new one. */
const place = computed(() => JSON.stringify([props.target, props.step]))
watch(place, () => {
  if (!wanted.value) return
  missing.value = false
  ready.value = false
  stage.turn()
}, { flush: 'post' })
// Other words about the same thing: they change where they stand.
watch(() => [props.text, props.missingText, props.total], swap)

/** Somebody goes by keys: the card, which takes the focus where it has no button to go on, shows that it has it. */
const keys = ref(false)
let opener: HTMLElement | null = null
/** What was shown last: a closing word in the middle of the page is about nothing. */
let last: HTMLElement | null = null
/** The last target was used by key, and nothing has been shown since. */
let byKey = false
/**
 * What held the focus has gone, or was left on the way here: the card takes it, or Tab would begin at the top. From the card it goes on to a button that came later.
 * A place to read from, the main part of a new page or a receipt, is none to go on at: the card, which is read out as well, takes it from there.
 * Who used the last target by key goes on by key: what the page handed the focus to meanwhile, the next row of a list, is not what is shown now.
 */
function takeUp(): void {
  const held = document.activeElement as HTMLElement
  const elsewhere = byKey && !stage.element()?.contains(held)
  byKey = false
  if (wanted.value && !props.acting && (elsewhere || controlsIn(held)[0] !== held)) focus()
}
watch(wanted, async (open) => {
  if (open) {
    opener = document.activeElement as HTMLElement | null
    keys.value = opener !== document.body && opener?.matches(':focus-visible') === true
    shown.value = true
    missing.value = met = ready.value = byKey = false
    stack.push(bubble)
    listen(true)
    await nextTick()
    if (!wanted.value) return
    stage.start(props.pointer && opener !== document.body ? opener : null)
  } else {
    listen(false)
    drop()
    giveBack()
    ready.value = false
    const out = layer.value?.animate?.([{ opacity: 1 }, { opacity: 0 }], timing(bubble.value!))
    await out?.finished.catch(() => undefined)
    if (wanted.value) return
    stage.stop()
    shown.value = false
  }
}, { immediate: true })
onBeforeUnmount(() => {
  listen(false)
  drop()
  if (wanted.value) giveBack()
})

function drop(): void {
  if (stack.includes(bubble)) stack.splice(stack.indexOf(bubble), 1)
}

/** The focus goes to what was shown last, where the person goes on; else back to where it came from. */
function giveBack(): void {
  const held = bubble.value?.contains(document.activeElement) ?? false
  if (!held && document.activeElement !== document.body) return
  if (!goOnAt(stage.element() ?? last) && opener?.isConnected) opener.focus({ preventScroll: true })
  opener = last = null
}

function listen(on: boolean): void {
  const act = on ? 'addEventListener' : 'removeEventListener'
  window[act]('keydown', onKeydown as EventListener, true)
  window[act]('click', onUse, true)
  window[act]('change', onUse, true)
  window[act]('pointerdown', onPointerdown, true)
}

/**
 * After a press of the pointer the page may have handed the focus on, to the next row of a list, where nobody can see it. The first
 * Enter or Space is meant for what is shown and not for that: it brings the focus to the card.
 */
function isUnseen({ key, target }: KeyboardEvent): boolean {
  if ((key !== 'Enter' && key !== ' ') || !wanted.value || !ready.value || props.acting || !(target instanceof HTMLElement)) return false
  return controlsIn(target)[0] === target && !target.matches('input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"]), select, textarea, [contenteditable]') && !stage.element()?.contains(target)
}

function onPointerdown(): void {
  keys.value = false
}

/** A press on the target, or a value in its field; seen before the page acts on it, told after. */
function onUse(event: Event): void {
  const target = stage.element()
  const from = event.target instanceof Element ? event.target : null
  // A button that says it is not ready takes the click and does nothing with it.
  if (!target || !from || !target.contains(from) || from.closest('[aria-disabled="true"]')) return
  const field = from.closest('input:not([type="submit"], [type="button"], [type="reset"], [type="image"]), select, textarea')
  // A click on a label is followed by one on its control.
  if (event.type === 'click' && !field && from.closest('label')?.control) return
  // Going into a field is not yet a value, and a box is ticked by the change that follows its click.
  if (event.type === 'click' ? field !== null || !(from.closest('a[href], button, summary, [role="button"], [role="option"], [role="menuitem"], [role="tab"], [role="switch"], [tabindex]') || from.matches('input') || target === from) : field === null) return
  // To another tab or window: this page stays where it was, and so does the step.
  if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey) && from.closest('a[href]')) return
  used()
}
/** Leaving a field for Next says so a moment after Next has gone on: that is about the step before. */
function used(): void {
  const said = place.value
  byKey = keys.value
  setTimeout(() => { if (wanted.value && place.value === said) emit('acted') })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  const pointed = !keys.value
  keys.value = true
  const inside = event.target instanceof Element && bubble.value?.contains(event.target)
  if (pointed && !inside && isUnseen(event)) {
    event.preventDefault()
    event.stopImmediatePropagation()
    focus()
    return
  }
  if (event.key === 'Escape') {
    // Of two that stand open the later one goes first; an agent at work is stopped before anything else.
    if ((stack.at(-1) !== bubble || listOpen()) && !props.pointer) return
    // The X of a dialog is what is asked for, and Escape is its key: the dialog hears it, and what was asked for is done.
    if (!props.acting && stage.element()?.matches('[data-modal-close]')) return used()
    // The first Escape ends this; a dialog under it keeps what was typed and waits for the second.
    // A line that only tells how it went ends with whatever Escape means to the page.
    if (!props.acting || props.pointer) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    emit('close')
  } else if (event.key === 'Tab' && !props.acting) {
    if (step(event.target as Element | null, event.shiftKey)) event.preventDefault()
  } else if (inside && !event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    const forward = (event.key === 'ArrowRight') !== (getComputedStyle(bubble.value!).direction === 'rtl')
    if (!(forward ? props.canNext : props.canBack)) return
    answer(forward ? 'next' : 'back')
    event.preventDefault()
  }
}

/** A list or a menu that has opened since, with the focus in it: Escape is about that first. */
function listOpen(): boolean {
  const held = document.activeElement
  const panel = held?.closest('[popover]')
  return held?.matches('[role="combobox"][aria-expanded="true"]') === true || (panel != null && panel !== layer.value && !panel.contains(stage.element()))
}

/** Next or Back, once for every place: a second press on the way to the next one is not about it. */
function answer(way: 'next' | 'back'): void {
  if (!ready.value) return
  if (way === 'next') emit('next')
  else emit('back')
}

/** Tab goes from the bubble to its target and Shift+Tab back, however far apart they stand in the page. */
function step(from: Element | null, back: boolean): boolean {
  const target = stage.element()
  if (!bubble.value || !from) return false
  const stops = (root: HTMLElement) => controlsIn(root).filter(control => control.tabIndex >= 0)
  const own = stops(bubble.value)
  const theirs = target ? stops(target) : []
  // In a list with one stop for Tab the others wait for the arrow keys: what is shown can be gone to all the same.
  if (target && theirs.length === 0) theirs.push(...controlsIn(target).slice(0, 1))
  // A row or a card holds nothing to stop at: the way goes on behind it.
  if (target && theirs.length === 0) theirs.push(...stops(openDialog() ?? document.body).filter(control => !bubble.value!.contains(control) && target.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).slice(0, 1))
  if (!back && from === own.at(-1) && theirs[0]) theirs[0].focus()
  else if (back && from === theirs[0] && own.length > 0) own.at(-1)!.focus()
  else if (from === document.body && own[0]) own[0].focus()
  else return false
  return true
}

/**
 * Puts the focus on the button that answers (`data-answer`), else the primary one, else on the bubble: with the
 * focus on a button the only ring around something large is the one around what is shown.
 */
function focus(): void {
  if (!document.hasFocus()) return
  const answer = ['[data-answer]', '[data-variant="primary"]'].map(selector => bubble.value?.querySelector<HTMLElement>(selector)).find(Boolean)
  ;(answer ?? bubble.value)?.focus({ preventScroll: true })
}

/** The agent presses: the pointer dips and the ring closes, for as long as `--ui-duration-fast`. */
async function press(): Promise<void> {
  if (typeof bubble.value?.animate !== 'function') return
  pressed.value = true
  await new Promise(resolve => setTimeout(resolve, timing(bubble.value!).duration / props.speed))
  pressed.value = false
}

defineExpose({ focus, press, arrived: stage.arrived })
</script>

<template>
  <Teleport to="body">
    <div
      v-if="shown" ref="layer" popover="manual" class="ui-spotlight"
      :data-dim="!acting && !wide && !missing ? '' : undefined" :data-pressed="pressed || undefined"
    >
      <div ref="light" class="ui-spotlight__light" />
      <div ref="ring" class="ui-spotlight__ring" />
      <div
        ref="bubble" class="ui-spotlight__bubble" style="opacity: 0" :data-variant="acting ? 'line' : 'card'" :data-closable="!acting && closable || undefined" :data-keys="keys || undefined" :inert="(!ready && !acting) || undefined" tabindex="-1" data-agent-ui
        :role="acting ? 'group' : 'dialog'" :aria-labelledby="textId"
      >
        <div class="ui-spotlight__words">
          <p :id="textId" class="ui-spotlight__text" aria-live="polite"><template v-for="(part, at) in aroundNumbers(words.text)" :key="at"><span v-if="at % 2" class="ui-spotlight__number">{{ part }}</span><template v-else>{{ part }}</template></template></p>
          <slot />
        </div>
        <div class="ui-spotlight__foot">
          <span v-if="words.step && words.total" class="ui-spotlight__count">{{ t(acting ? 'ui.positionOf' : 'ui.stepOf', { n: words.step, total: words.total }) }}</span>
          <slot name="actions">
            <Button v-if="canBack" size="sm" variant="ghost" @click="answer('back')">{{ t('ui.back') }}</Button>
            <Button v-if="canNext" size="sm" variant="primary" @click="answer('next')">{{ nextLabel ?? t(words.step && words.step === words.total ? 'ui.done' : 'ui.next') }}</Button>
          </slot>
        </div>
        <Button v-if="!acting && closable" class="ui-spotlight__close" size="sm" variant="ghost" :label="closeLabel ?? t('ui.close')" @click="emit('close')">
          <template #icon><Icon name="x" /></template>
        </Button>
      </div>
      <div v-if="pointer" ref="pointerElement" class="ui-spotlight__pointer" aria-hidden="true">
        <svg class="ui-spotlight__arrow" viewBox="0 0 24 24"><path d="M2 1.5 V17.6 L6.3 13.6 L9.3 20.4 L12.5 19 L9.6 12.4 H15.4 Z" /></svg>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* A popover without a look of its own, over the whole screen; nothing in it takes a press but the
   bubble. Its times are not a transition: ui/agent/glide.ts reads them for what travels. */
.ui-spotlight {
  position: fixed;
  inset: 0;
  width: auto;
  height: auto;
  margin: 0;
  padding: 0;
  overflow: visible;
  border: 0;
  border-radius: var(--ui-radius-control);
  background: none;
  color: var(--ui-ink);
  pointer-events: none;
  transition: none var(--ui-duration) var(--ui-ease) calc(var(--ui-moves) * 1ms);
}

/* Dimmed by the shadow of what stays bright, so the hole has corners. Around something round the shadow is
   round, too: it has to reach the far corner of the screen. In a dialog the page is dark already. The ring is an outline, because forced colours take shadows away. */
.ui-spotlight__light { position: fixed; top: 0; left: 0; box-shadow: 0 0 0 150vmax transparent; transition: box-shadow var(--ui-duration) var(--ui-ease); }
.ui-spotlight[data-dim] .ui-spotlight__light { box-shadow: 0 0 0 150vmax var(--ui-scrim); }
dialog > .ui-spotlight[data-dim] .ui-spotlight__light { box-shadow: none; }
.ui-spotlight__ring { position: fixed; top: 0; left: 0; visibility: hidden; outline: 2px solid var(--ui-accent); transition: outline-offset var(--ui-duration-fast) var(--ui-ease); }
.ui-spotlight[data-pressed] .ui-spotlight__ring { outline-offset: calc(var(--ui-motion) * -0.125rem); }

.ui-spotlight__bubble {
  position: fixed;
  top: 0;
  left: 0;
  width: max-content;
  max-width: min(22rem, calc(100% - 2 * var(--ui-space-3)));
  max-height: calc(100dvh - 2 * var(--ui-space-3));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--ui-space-4);
  background: var(--ui-raised);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-lg);
  pointer-events: auto;
  transform-origin: top left;
  transition: none var(--ui-duration-fast) var(--ui-ease-out);
}
.ui-spotlight__bubble[data-side="top"] { transform-origin: bottom left; }
/* The bubble takes the focus as a place to read from. Who works with the keyboard sees that it did; for
   everybody else the one ring is around what is shown. */
.ui-spotlight__bubble:focus:not([data-keys]) { outline: none; }
.ui-spotlight__text { font-size: var(--ui-text-sm); text-wrap: pretty; }
.ui-spotlight__text:empty { display: none; }
/* The number of a record is not torn apart at the end of a line. */
.ui-spotlight__number { white-space: nowrap; }
.ui-spotlight__words { display: grid; gap: var(--ui-space-3); }
.ui-spotlight__bubble[data-closable] .ui-spotlight__words { padding-inline-end: var(--ui-space-8); }
.ui-spotlight__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
.ui-spotlight__foot:empty { display: none; }
.ui-spotlight__count { margin-inline-end: auto; padding-inline-end: var(--ui-space-2); white-space: nowrap; font-size: var(--ui-text-xs); color: var(--ui-muted); }
.ui-spotlight__close { position: absolute; inset-block-start: var(--ui-space-2); inset-inline-end: var(--ui-space-2); }

/* On a phone it is as wide as what it speaks about, and a button wider than a thumb. */
@media (width < 40rem) { .ui-spotlight__bubble[data-variant="card"] { width: calc(100% - 2 * var(--ui-space-4)); max-width: none; } }
@media (pointer: coarse) { .ui-spotlight__foot :deep(.ui-button:not([data-icon-only])) { min-width: 4.5rem; } }

/* While somebody else acts it is one line: what happens now, how far it is, the way to take over. */
.ui-spotlight__bubble[data-variant="line"] { max-width: min(30rem, calc(100% - 2 * var(--ui-space-3))); display: flex; align-items: center; gap: var(--ui-space-4); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); box-shadow: var(--ui-shadow-md); }
.ui-spotlight__bubble[data-variant="line"] .ui-spotlight__foot { flex-wrap: nowrap; margin: 0; }

.ui-spotlight__pointer { position: fixed; top: 0; left: 0; visibility: hidden; }
.ui-spotlight__arrow {
  width: var(--ui-space-6);
  height: var(--ui-space-6);
  margin: calc(var(--ui-space-6) * -1.5 / 24) 0 0 calc(var(--ui-space-6) * -2 / 24);
  overflow: visible;
  fill: var(--ui-accent);
  stroke: var(--ui-surface);
  stroke-width: 1.5;
  stroke-linejoin: round;
  transform-origin: top left;
  transition: scale var(--ui-duration-fast) var(--ui-ease), fill var(--ui-duration-fast) var(--ui-ease);
}
.ui-spotlight[data-pressed] .ui-spotlight__arrow { scale: calc(1 - var(--ui-motion) * 0.14); fill: var(--ui-accent-active); }
</style>
