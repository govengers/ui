<script setup lang="ts">
// Dialog: the native <dialog> as a modal in the middle, a panel from the bottom on phones (D9). How it
// opens, stays and leaves is ui/modal.ts; its parts are DialogFrame.vue and the pull of a finger is
// pull.ts, both shared with Sheet; where it stands is place.ts. This file is its size and its props.
import { computed, mergeProps, ref, useId } from 'vue'
import DialogFrame from './DialogFrame.vue'
import { usePanel, type PanelProps } from './panel'
import { usePlace } from './place'
import { usePhone } from '../media'
import { usePull } from './pull'

const props = withDefaults(defineProps<PanelProps & {
  size?: 'sm' | 'md' | 'lg' | 'xl' | undefined
  /** `danger`: for what cannot be taken back. */
  variant?: 'default' | 'danger' | undefined
}>(), { size: 'md', variant: 'default', dirty: undefined })

/** Open state. */
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ close: [] }>()
defineSlots<{ default?: () => unknown; header?: () => unknown; actions?: (props: { close: () => void }) => unknown }>()

const id = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const { bind, frame, close, asking, discard } = usePanel(dialog, open, props, () => emit('close'))

const phone = usePhone()
usePlace(dialog, () => !props.inline && !phone.value)
const pulls = computed(() => phone.value && !props.inline && !props.persistent)
const pull = usePull(dialog, () => (pulls.value && !props.busy ? 'down' : undefined), close)
</script>

<template>
  <dialog
    ref="dialog"
    class="ui-dialog ui-modal"
    :role="variant === 'danger' ? 'alertdialog' : undefined"
    :data-size="size"
    :data-variant="variant"
    :data-inline="inline || undefined"
    :aria-labelledby="$slots.header ? undefined : `${id}-title`"
    :aria-label="$slots.header ? title : undefined"
    :aria-describedby="description ? `${id}-description` : undefined"
    v-bind="mergeProps(bind, pull)"
  >
    <DialogFrame v-bind="frame" :id="id" v-model:asking="asking" :pull="pulls" :danger="variant === 'danger'" @close="close" @discard="discard">
      <template v-if="$slots.header" #header><slot name="header" /></template>
      <template v-if="$slots.default" #default><slot /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" :close="close" /></template>
    </DialogFrame>
  </dialog>
</template>

<style scoped>
/* How it comes and goes, its ground and reduced motion: .ui-modal in ui/motion.css. */
.ui-dialog {
  width: 100%;
  max-width: 32rem;
  /* Less air around it on a low screen, where the dialog needs the room. */
  max-height: calc(100dvh - var(--ui-keyboard, 0px) - 2 * min(var(--ui-space-8), 4dvh));
  inset-block-end: var(--ui-keyboard, 0px);
  padding: 0;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  /* A table in it lies on its ground, not on a box in the colour of the page. */
  --ui-table-ground: var(--ui-raised);
  --ui-table-stripe: color-mix(in srgb, var(--ui-ink) 5%, var(--ui-raised));
  --ui-table-head: var(--ui-table-head-card);
  /* From the ink: a raised ground can have the very grey of the page's own rules. */
  --ui-divider: color-mix(in srgb, var(--ui-ink) 16%, transparent);
  --ui-table-rule: var(--ui-divider);
  color: var(--ui-ink);
  box-shadow: var(--ui-shadow-lg);
  /* Mostly it is the body that scrolls: DialogFrame.vue. */
  overflow: hidden auto;
  overscroll-behavior: contain;
  /* It holds the focus itself where no control should: its edge says so well enough. */
  outline: none;
  /* Not under [open]: during the exit open is gone while allow-discrete keeps display: flex. */
  flex-direction: column;
}
/* Only when open: a display value on the closed dialog would override the UA's display: none. */
.ui-dialog[open] { display: flex; }
.ui-dialog[data-size="sm"] { max-width: 24rem; }
.ui-dialog[data-size="lg"] { max-width: 48rem; }
.ui-dialog[data-size="xl"] { max-width: 64rem; }
/* What it holds has headings of its own. */
.ui-dialog:is([data-size="lg"], [data-size="xl"]) { --ui-dialog-title: var(--ui-text-xl); }
/* The page scrolls it, however long it is. */
.ui-dialog[data-inline] { position: static; max-height: none; margin: 0; box-shadow: none; }

/* Phones: from the bottom edge and as wide as the screen, like a Sheet. */
@media (max-width: 48rem) {
  .ui-dialog:not([data-inline]) {
    --ui-modal-from: calc(var(--ui-moves) * 100%);
    --ui-modal-fade: var(--ui-moves);
    --ui-modal-in: var(--ui-duration-slow);
    --ui-modal-out: var(--ui-duration);
    max-width: none;
    max-height: min(90dvh, calc(100dvh - var(--ui-keyboard, 0px) - var(--ui-space-4)));
    margin: auto 0 0;
    border-width: var(--ui-border-width) 0 0;
    border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0;
  }
}
/* Only a look whose tables have a second ground has one here. */
@container style(--ui-table-stripe: var(--ui-table-ground)) { .ui-dialog { --ui-table-stripe: var(--ui-table-ground); } }
</style>
