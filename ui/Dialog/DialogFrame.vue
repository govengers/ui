<script setup lang="ts">
// The parts of Dialog and Sheet: head, body and foot. The body scrolls between the other two, which get
// a line and a shadow only while something lies under them; where the body would have next to no room, the
// whole panel scrolls. The foot holds the error, the actions, and in their place the question before typed
// text is lost.
import { computed, mergeProps, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBeyond } from '../beyond'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { controlsIn, hold } from '../focus'
import type { FrameProps, Typed } from './panel'

const props = defineProps<FrameProps & {
  id: string
  typed: Typed
  danger?: boolean | undefined
  /** On phones a bar at the top says that a finger can pull it down. */
  pull?: boolean | undefined
  /** A picture in the page: it has no X, for there is nothing to close. */
  preview?: boolean | undefined
}>()
const asking = defineModel<boolean>('asking', { required: true })
const emit = defineEmits<{ close: []; discard: [] }>()
const { t } = useI18n()

const start = ref<HTMLElement | null>(null)
const end = ref<HTMLElement | null>(null)
// A pixel late, so that a fraction of one at the end of the way draws no line.
const above = useBeyond(start, 'top', () => -1)
const below = useBeyond(end, 'bottom', () => -1)

// A long text without a control in it is a stop of the Tab key itself, so that keys can scroll it in every browser.
const body = useTemplateRef<HTMLElement>('body')
const reads = ref(false)
watch([above, below], () => { reads.value = (above.value || below.value) && controlsIn(body.value!).every((control) => control === body.value) }, { flush: 'post' })

// While the call runs, what was sent stays as it was sent: a letter typed now would be lost with the
// dialog, and a button in the body could contradict it. The dialog keeps the focus for the field.
watch(() => props.busy, (now) => {
  const dialog = body.value?.closest('dialog')
  if (now && dialog && body.value!.contains(document.activeElement)) hold(dialog, true)
})

const wrap = computed(() => (props.form ? mergeProps({ ...props.form }, props.typed) : {}))

// The question takes the focus to its harmless answer, and gives it back to the field it came from.
const question = ref<HTMLElement | null>(null)
let field: HTMLElement | undefined
function onFocusin(event: FocusEvent): void {
  field = event.target as HTMLElement
  // Back in a field with the Tab key: that is "Keep editing", as a press in there is.
  asking.value = false
}
watch(asking, async (now) => {
  // Discarded, it is asked no more only when the panel opens again, for another record maybe.
  const goesOn = question.value?.closest('dialog')?.open
  await nextTick()
  if (now) question.value?.querySelector<HTMLElement>('button')?.focus()
  else if (goesOn) field?.focus()
})
// Where the panel itself scrolls, the reason could lie below the button that was pressed. The page
// around a preview does not scroll to it.
const reason = ref<HTMLElement | null>(null)
watch(reason, (now) => { if (!props.preview) now?.scrollIntoView?.({ block: 'nearest' }) })

/** Escape takes the question back, not the whole panel. */
function onEscape(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
  asking.value = false
}
</script>

<template>
  <header class="ui-dialog__header" :data-over="above || undefined" :data-pull="pull || undefined" :data-own="$slots.header ? '' : undefined">
    <Icon v-if="danger" name="triangle-exclamation-point" class="ui-dialog__icon" />
    <div class="ui-dialog__heading"><slot name="header"><h2 :id="`${id}-title`" class="ui-dialog__title">{{ title }}</h2></slot></div>
    <Button v-if="!persistent && !preview" variant="ghost" :label="t('ui.close')" class="ui-dialog__close" data-modal-close :disabled="busy" @click="emit('close')">
      <template #icon><Icon name="x" /></template>
    </Button>
    <p v-if="description" :id="`${id}-description`" class="ui-dialog__description">{{ description }}</p>
  </header>
  <component :is="form ? 'form' : 'div'" class="ui-dialog__main" v-bind="wrap">
    <div v-if="$slots.default" class="ui-dialog__middle">
      <div
        ref="body" class="ui-dialog__body" data-modal-text :data-waits="asking || undefined" :inert="busy || undefined"
        :tabindex="reads ? 0 : undefined" :role="reads ? 'group' : undefined" :aria-label="reads ? title : undefined"
        @focusin="onFocusin" @pointerdown="asking = false"
      ><span ref="start" class="ui-dialog__edge" /><slot /><span ref="end" class="ui-dialog__edge" /></div>
    </div>
    <footer v-if="$slots.actions || error || asking" class="ui-dialog__foot" :data-over="below || undefined">
      <p v-if="error" ref="reason" class="ui-dialog__error" role="alert"><Icon name="circle-exclamation-point" class="ui-dialog__error-icon" /><span>{{ error }}</span></p>
      <div class="ui-dialog__last">
        <div v-if="$slots.actions" class="ui-dialog__actions" :inert="asking || undefined"><slot name="actions" :close="() => emit('close')" /></div>
        <div v-if="asking" ref="question" class="ui-dialog__question" role="group" :aria-labelledby="`${id}-discard`" @keydown.esc="onEscape">
          <p :id="`${id}-discard`">{{ t('ui.discardAsk') }}</p>
          <div class="ui-dialog__answers">
            <Button @click="asking = false">{{ t('ui.keepEditing') }}</Button>
            <Button variant="danger" @click="emit('discard')">{{ t('ui.discard') }}</Button>
          </div>
        </div>
      </div>
    </footer>
  </component>
</template>

<style scoped>
.ui-dialog__header, .ui-dialog__foot { position: relative; z-index: 1; flex: none; }
/* The line and the shadow of what lies over the scrolled body; the shadow alone does not show in the
   dark, the line alone reads as a border. */
.ui-dialog__header::after, .ui-dialog__foot::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  box-shadow: 0 0 0 var(--ui-border-width) var(--ui-raised-line), var(--ui-shadow-md);
  opacity: 0;
  transition: opacity var(--ui-duration-fast) var(--ui-ease);
}
/* Its shadow falls upwards. */
.ui-dialog__foot::after { transform: scaleY(-1); }
:is(.ui-dialog__header, .ui-dialog__foot)[data-over]::after { opacity: 1; }

/* The mark, the title and the cross; the description goes on under the cross. */
.ui-dialog__header { container-type: inline-size; --_title: var(--ui-dialog-title, var(--ui-text-lg)); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; padding: var(--ui-card-p) var(--ui-card-p) var(--ui-space-3); }
/* As a band it is dark: its words stand in the middle of it, and the body keeps away from its edge. */
.ui-dialog__header { background: var(--ui-modal-head); color-scheme: var(--ui-modal-head-scheme); color: var(--ui-ink); }
@container style(--ui-modal-head-scheme: dark) {
  .ui-dialog__header:not([data-pull]) { padding-block: var(--ui-space-4); }
  .ui-dialog__middle > .ui-dialog__body { --_start: var(--ui-space-5); }
}
/* A heading of the page's own may hold Buttons: the cross stands in one row with them. */
.ui-dialog__header[data-own] { align-items: center; }
.ui-dialog__heading { grid-column: 2; overflow-wrap: anywhere; text-wrap: balance; }
.ui-dialog__title { font-size: var(--_title); }
.ui-dialog__icon { grid-column: 1; margin-block-start: calc((var(--_title) * var(--ui-leading-tight) - var(--ui-icon-md)) / 2); margin-inline-end: var(--ui-space-3); color: var(--ui-danger); }
.ui-dialog__description { grid-column: 2 / -1; margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); overflow-wrap: anywhere; text-wrap: pretty; }
/* Large text on a phone: every letter of the title has the room of the mark, or one word stands on each line. */
@container (max-width: 16rem) {
  .ui-dialog__icon { display: none; }
  .ui-dialog__description { grid-column: 1 / -1; }
}
/* On the line of the title and with its cross on the edge of the text; its box reaches beyond both. */
.ui-dialog__close { grid-column: 3; margin-block: calc((var(--_title) * var(--ui-leading-tight) - var(--ui-control-h)) / 2); margin-inline: var(--ui-space-2) calc((var(--ui-control-h) - var(--ui-icon-md)) / -2); }

/* No box: head, body and foot share the height of the panel. */
.ui-dialog__main { display: contents; }
/* As high as what is in it. When the panel is full it gives way, but to no less than 12rem or 30 percent of
   the screen: its height is not used as one, it only limits the least height of a flex item. Below that (a
   phone on its side) the panel itself scrolls, head and foot with it. */
.ui-dialog__middle { flex: 1 1 content; height: min(12rem, 30dvh); display: flex; flex-direction: column; min-width: 0; }
.ui-dialog__body {
  /* Its own scroll box: something sticky in it stands flush with its edges, not at the shell's bars
     and not at its padding. */
  --_start: var(--ui-space-1);
  --_end: var(--ui-space-3);
  --ui-sticky-top: calc(-1 * var(--_start));
  --ui-sticky-bottom: calc(-1 * var(--_end));
  /* What is placed absolutely in it, a text for screen readers for one, scrolls with it and gives the panel nothing to scroll. */
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: var(--_start) var(--ui-card-p) var(--_end);
  scroll-padding-block: var(--ui-space-3);
}
.ui-dialog__body:focus-visible { outline-offset: -2px; }
/* The question is what counts now, and what was typed is what it asks about: it steps back and stays readable (4.5:1 in
   every look). A press in here is an answer, too: it goes on. */
.ui-dialog__body { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-dialog__body[data-waits] { opacity: 0.8; }
/* Nothing below it. */
.ui-dialog__middle:last-child > .ui-dialog__body { --_end: max(var(--ui-card-p), env(safe-area-inset-bottom, 0px)); }
.ui-dialog__edge { display: block; height: 0; }

/* At the bottom of a Sheet also when there is no body. */
.ui-dialog__foot { margin-block-start: auto; padding: var(--ui-space-3) var(--ui-card-p) max(var(--ui-card-p), env(safe-area-inset-bottom, 0px)); }
.ui-dialog__error {
  display: flex;
  gap: var(--ui-space-2);
  margin-block-end: var(--ui-space-3);
  padding: var(--ui-space-2) var(--ui-space-3);
  /* Seen in forced colours, which take the ground away. */
  outline: var(--ui-border-width) solid transparent;
  outline-offset: calc(-1 * var(--ui-border-width));
  border-radius: var(--ui-radius-control);
  background: var(--ui-danger-soft);
  color: var(--ui-on-danger-soft);
  font-size: var(--ui-text-sm);
  overflow-wrap: anywhere;
  animation: ui-dialog-says var(--ui-duration-fast) var(--ui-ease-out) backwards;
}
.ui-dialog__error-icon { margin-block-start: calc((1lh - var(--ui-icon-md)) / 2); color: var(--ui-danger); }
/* The question lies where the actions were, so the foot keeps its height where it can. */
.ui-dialog__last { display: grid; grid-template-columns: minmax(0, 1fr); }
.ui-dialog__last > * { grid-area: 1 / 1; align-self: end; }
.ui-dialog__actions, .ui-dialog__answers { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--ui-space-2); }
/* One that is longer than its row takes a second line, before it runs over the edge. */
:is(.ui-dialog__actions, .ui-dialog__answers) > :deep(.ui-button) { max-width: 100%; padding-block: calc(var(--ui-control-h) * 0.18); white-space: normal; text-wrap: balance; }
.ui-dialog__actions[inert] { visibility: hidden; }
.ui-dialog__question { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-3); animation: ui-dialog-says var(--ui-duration) var(--ui-ease-out) backwards; }
.ui-dialog__question p { font-weight: var(--ui-weight-medium); }
@keyframes ui-dialog-says { from { opacity: 0; translate: 0 var(--ui-travel-sm); } }

/* Phones: the actions share the width; where they do not fit side by side, the last one stands on top. */
@media (max-width: 48rem) {
  .ui-dialog__actions, .ui-dialog__answers { flex-wrap: wrap-reverse; }
  :is(.ui-dialog__actions, .ui-dialog__answers) > :deep(.ui-button) { flex: 1 1 0; min-width: fit-content; }
  /* A sentence among them is read before them. */
  .ui-dialog__actions > :deep(p) { order: 1; flex: 1 1 100%; }
  .ui-dialog__answers { flex: 1 1 100%; }
  .ui-dialog__header[data-pull] { padding-block-start: calc(var(--ui-space-5) + var(--ui-space-1)); user-select: none; -webkit-user-select: none; }
  .ui-dialog__header[data-pull]::before { content: ""; position: absolute; inset-block-start: var(--ui-space-2); inset-inline-start: 50%; width: 2.25rem; height: 0.25rem; margin-inline-start: -1.125rem; border-radius: var(--ui-radius-pill); background: var(--ui-border-strong); }
}
</style>
