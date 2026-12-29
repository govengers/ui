<script setup lang="ts">
// ActionBar: what one can do with a form (save, cancel), in reach at the bottom while there is
// something to save. `state` says where the form stands: the bar comes when something has changed and
// goes when it is saved. It must come AFTER the content in DOM order: position sticky only engages
// with preceding scrollable content.
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { scroller, useBeyond } from '../beyond'
import { controlsIn } from '../focus'
import Icon from '../Icon/Icon.vue'

const props = withDefaults(defineProps<{
  /** Stays at the bottom of the screen while the form scrolls. With a `state`, while there is something to save. */
  sticky?: boolean | undefined
  /** Without it the bar says nothing by itself: a wizard, a form that is always complete. */
  state?: 'clean' | 'dirty' | 'saving' | 'error' | undefined
}>(), { sticky: true })
const slots = defineSlots<{
  /** In place of the words of the state. */
  lead?: () => unknown
  /** Far from the others: delete, reject. */
  danger?: () => unknown
  default?: () => unknown
}>()
const { t } = useI18n()

/** From saving to clean: it is saved, and says so for a moment. */
const saved = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
watch(() => props.state, (now, before) => {
  clearTimeout(timer)
  saved.value = before === 'saving' && now === 'clean'
  if (saved.value) timer = setTimeout(() => { saved.value = false }, 2000)
})
onBeforeUnmount(() => clearTimeout(timer))

const shown = computed(() => saved.value ? 'saved' as const : props.state)
const words = computed(() => ({ dirty: t('ui.unsavedChanges'), saving: t('ui.barSaving'), saved: t('ui.barSaved'), error: t('ui.barFailed'), clean: undefined })[shown.value ?? 'clean'])
/** The Button that saves turns by itself. */
const sign = computed(() => shown.value === 'saved' ? 'check' : shown.value === 'error' ? 'circle-exclamation-point' : undefined)

/** Nothing is left to save, but the keyboard is on one of its Buttons: it stays until the person goes on, or they would stand on something out of sight. */
const held = ref(false)
const stays = computed(() => props.sticky && (shown.value !== 'clean' || held.value))
// Over the page while the end of the form is still below: only then it has a ground of its own.
const bar = ref<HTMLElement | null>(null)
const stuck = useBeyond(bar, 'bottom', () => 1 + (stays.value && bar.value ? parseFloat(getComputedStyle(bar.value).bottom) || 0 : 0), true)
const over = computed(() => (stays.value || leaves.value) && stuck.value)
/** Nothing left to save: it goes down over the edge before it takes its place at the end of the form. */
const leaves = ref(false)
watch(shown, (now) => { held.value = now === 'clean' && stuck.value && !!bar.value?.querySelector(':focus-visible') }, { flush: 'sync' })
function onFocusout(): void {
  // A Button that goes with what it did has its successor a tick later (onBeforeUpdate).
  void nextTick(() => { if (!bar.value?.contains(document.activeElement)) held.value = false })
}
watch(stays, async (now) => {
  leaves.value = !now && stuck.value
  if (!leaves.value) return
  await nextTick()
  await Promise.allSettled((bar.value?.getAnimations?.() ?? []).map(motion => motion.finished))
  leaves.value = false
})

// Discard goes with what it discarded: the focus stays in the bar, on the Button that is left.
onBeforeUpdate(() => {
  const button = document.activeElement
  if (!button || !bar.value?.contains(button)) return
  void nextTick(() => {
    if (!button.isConnected && document.activeElement === document.body && bar.value) controlsIn(bar.value).at(-1)?.focus({ preventScroll: true })
  })
})

// A field that the browser (native validation), a script or Tab focuses scrolls clear of the bar and of what it
// stands on, with a little room for the field's error line (WCAG 2.2 SC 2.4.11): the box it sticks in, which is
// the page or the body of a dialog, is told how high it is, with two lines of words as well.
let size: ResizeObserver | undefined
let padded: HTMLElement | undefined
function pad(): void {
  const box = stays.value && bar.value ? (scroller(bar.value) ?? document.documentElement) as HTMLElement : undefined
  if (padded && padded !== box) padded.style.scrollPaddingBottom = ''
  padded = box
  if (box) box.style.scrollPaddingBottom = `calc(max(0px, var(--ui-sticky-bottom, 0px)) + ${Math.ceil(bar.value!.offsetHeight)}px + var(--ui-space-3))`
}
onMounted(() => {
  pad()
  if (typeof ResizeObserver === 'undefined') return
  size = new ResizeObserver(pad)
  size.observe(bar.value!)
})
watch(stays, pad, { flush: 'post' })
/** The first change brings the bar over the field it is made in: the box scrolls by what it covers of it. A draft that is
    there from the start has no such field: the focus is on the page itself, whose end is far below. */
watch(stays, async (now) => {
  if (!now) return
  await nextTick()
  const field = document.activeElement
  if (!padded || !field?.matches('input, select, textarea, button, [contenteditable], [role]') || !bar.value || bar.value.contains(field) || !padded.contains(field) || !stuck.value) return
  // Where it will stand: at this moment it is still on its way in.
  const edge = padded === document.documentElement ? window.innerHeight : padded.getBoundingClientRect().bottom
  const hidden = field.getBoundingClientRect().bottom + 12 - (edge - (parseFloat(getComputedStyle(bar.value).bottom) || 0) - bar.value.offsetHeight)
  if (hidden > 0) padded.scrollBy({ top: hidden, behavior: 'instant' })
}, { flush: 'post' })
onBeforeUnmount(() => {
  size?.disconnect()
  if (padded) padded.style.scrollPaddingBottom = ''
})
</script>

<template>
  <div ref="bar" class="ui-action-bar" :data-sticky="stays || leaves || undefined" :data-sticks="over || undefined" :data-over="over || undefined" :data-leaves="leaves || undefined" :data-state="shown" @focusout="onFocusout">
    <div class="ui-action-bar__row">
      <div v-if="slots.danger" class="ui-action-bar__danger"><slot name="danger" /></div>
      <div class="ui-action-bar__lead" role="status"><slot name="lead"><span v-if="words" :key="words" class="ui-action-bar__words"><Icon v-if="sign" :name="sign" size="sm" />{{ words }}</span></slot></div>
      <div class="ui-action-bar__actions"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
/* Wider than the form by its padding on both sides, so its Buttons keep the form's edges whether it
   has a ground or not and nothing moves sideways when it gets one. */
.ui-action-bar {
  --_pad: min(var(--ui-space-4), var(--ui-page-p));
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  margin-inline: calc(-1 * var(--_pad));
  padding: var(--ui-space-3) var(--_pad);
}
/* Above what else sticks to the bottom: AppShell's phone bar sets --ui-sticky-bottom. */
.ui-action-bar[data-sticky] { position: sticky; bottom: var(--ui-sticky-bottom, 0px); z-index: var(--ui-z-sticky); }
.ui-action-bar::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border: solid var(--ui-raised-line);
  border-width: var(--ui-border-width) var(--ui-border-width) 0;
  border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0;
  background: var(--ui-raised);
  box-shadow: var(--ui-shadow-lg);
  opacity: 0;
  transition: opacity var(--ui-duration-fast) var(--ui-ease-out);
}
.ui-action-bar[data-over]::before { opacity: 1; }
/* The first change brings the bar in from the edge it stands on. */
.ui-action-bar[data-over][data-state="dirty"] { animation: ui-action-bar-in var(--ui-duration) var(--ui-ease-out) backwards; }
.ui-action-bar[data-leaves] { animation: ui-action-bar-in var(--ui-duration-fast) var(--ui-ease-out) reverse forwards; }
@keyframes ui-action-bar-in { from { translate: 0 calc(var(--ui-moves) * 100%); opacity: var(--ui-moves); } }

.ui-action-bar__row { display: flex; align-items: center; gap: var(--ui-space-3); }
.ui-action-bar__lead { flex: 1; min-width: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-action-bar__words { min-height: 1.5rem; display: inline-flex; align-items: center; gap: var(--ui-space-2); animation: ui-action-bar-words var(--ui-duration-fast) var(--ui-ease-out) backwards; }
.ui-action-bar[data-state="error"] .ui-action-bar__lead { color: var(--ui-danger); }
.ui-action-bar[data-state="saved"] .ui-action-bar__words { color: var(--ui-success-ink); }
@keyframes ui-action-bar-words { from { opacity: 0; translate: 0 var(--ui-travel-sm); } }
.ui-action-bar__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); }

/* It closes the edge of the screen, so that no half line of the form shows under it: on a narrow page from side to side. */
@media (max-width: 48rem) { .ui-action-bar::before { border-width: var(--ui-border-width) 0 0; border-radius: 0; } }
/* In a dialog or a panel it closes the edge at every width, over the padding of the body. */
:global(:is(.ui-dialog__body, .ui-sheet__body) .ui-action-bar) { --_pad: var(--ui-card-p); }
:global(:is(.ui-dialog__body, .ui-sheet__body) .ui-action-bar::before) { border-width: var(--ui-border-width) 0 0; border-radius: 0; }

/* Narrow: the words over the Buttons, and the last Button, the submit, takes the room that is left. The dangerous one keeps
   its distance; where that is not there it has a line of its own, before a word on a Button is cut. */
@container (max-width: 30rem) {
  .ui-action-bar__row { flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-6); }
  .ui-action-bar__lead { order: -1; flex-basis: 100%; }
  .ui-action-bar__lead:empty { display: none; }
  .ui-action-bar__actions { flex: 1 1 auto; max-width: 100%; }
  .ui-action-bar__danger { display: flex; max-width: 100%; }
  /* A label wider than the bar gets a second line. */
  .ui-action-bar :is(.ui-action-bar__actions, .ui-action-bar__danger) > :deep(*) { max-width: 100%; white-space: normal; }
  .ui-action-bar__actions > :deep(:last-child) { flex: 1 0 auto; max-width: 100%; }
}
/* On a wide screen the Buttons of a narrow form are as wide as their words, too: across a column a quiet "Save" looks like one
   more field. That leaves room beside them for the bar's own words, which come with the first change: Save stays where it is. */
@media (min-width: 48.0625rem) {
  .ui-action-bar .ui-action-bar__actions > :deep(:last-child) { flex: none; }
  @container (max-width: 30rem) { .ui-action-bar__lead:first-child:has(> .ui-action-bar__words) { flex-basis: auto; } }
}
@media print { .ui-action-bar { display: none; } }
</style>
