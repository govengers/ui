<script setup lang="ts">
// Sheet: a panel from an edge on the native <dialog> (D9), on phones always from the bottom. How it
// opens, stays and leaves is ui/modal.ts; its parts are Dialog's DialogFrame.vue and the pull of a finger
// Dialog's pull.ts. This file is its size, its place and its props.
import { computed, mergeProps, ref, useId } from 'vue'
import DialogFrame from '../Dialog/DialogFrame.vue'
import { usePanel, type PanelProps } from '../Dialog/panel'
import { usePull } from '../Dialog/pull'
import { usePhone } from '../media'

const props = withDefaults(defineProps<PanelProps & {
  size?: 'sm' | 'md' | 'lg' | 'xl' | undefined
  /** The edge it comes from on a wide screen. */
  side?: 'right' | 'left' | 'bottom' | undefined
}>(), { size: 'md', side: 'right', dirty: undefined })

/** Open state. */
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ close: [] }>()
defineSlots<{ default?: () => unknown; header?: () => unknown; actions?: (props: { close: () => void }) => unknown }>()

const id = useId()
const sheet = ref<HTMLDialogElement | null>(null)
const { bind, frame, close, asking, discard } = usePanel(sheet, open, props, () => emit('close'))

const phone = usePhone()
const edge = computed(() => (phone.value ? 'bottom' : props.side))
const pulls = computed(() => !props.inline && !props.persistent)
const pull = usePull(sheet, () => (!pulls.value || props.busy ? undefined : edge.value === 'bottom' ? 'down' : edge.value), close)
</script>

<template>
  <dialog
    ref="sheet"
    class="ui-sheet"
    :data-side="edge"
    :data-size="size"
    :data-inline="inline || undefined"
    :aria-labelledby="$slots.header ? undefined : `${id}-title`"
    :aria-label="$slots.header ? title : undefined"
    :aria-describedby="description ? `${id}-description` : undefined"
    v-bind="mergeProps(bind, pull)"
  >
    <DialogFrame v-bind="frame" :id="id" v-model:asking="asking" :pull="pulls" @close="close" @discard="discard">
      <template v-if="$slots.header" #header><slot name="header" /></template>
      <template v-if="$slots.default" #default><slot /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" :close="close" /></template>
    </DialogFrame>
  </dialog>
</template>

<style scoped>
/* How it slides in, its ground and reduced motion: .ui-sheet in ui/motion.css. */
.ui-sheet {
  --_w: 28rem;
  /* A look may let it stand free of the edge, as a card with corners and a line all around. */
  --_in: var(--ui-sheet-inset);
  --_line: min(var(--ui-border-width), var(--_in) * 1000);
  position: fixed;
  width: min(var(--_w), 100% - 2 * var(--_in));
  max-width: none;
  height: auto;
  max-height: none;
  margin: 0;
  padding: 0;
  border: var(--_line) solid var(--ui-raised-line);
  border-radius: min(var(--ui-radius-card), var(--_in) * 1000);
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
.ui-sheet[open] { display: flex; }
.ui-sheet[data-size="sm"] { --_w: 20rem; }
.ui-sheet[data-size="lg"] { --_w: 40rem; }
.ui-sheet[data-size="xl"] { --_w: 56rem; }
/* What it holds has headings of its own. */
.ui-sheet:is([data-size="lg"], [data-size="xl"]) { --ui-dialog-title: var(--ui-text-xl); }

.ui-sheet[data-side="right"] { inset: var(--_in) var(--_in) calc(var(--_in) + var(--ui-keyboard, 0px)) auto; padding-right: env(safe-area-inset-right, 0px); border-left-width: var(--ui-border-width); }
.ui-sheet[data-side="left"] { inset: var(--_in) auto calc(var(--_in) + var(--ui-keyboard, 0px)) var(--_in); padding-left: env(safe-area-inset-left, 0px); border-right-width: var(--ui-border-width); }
.ui-sheet[data-side="bottom"] {
  --_in: 0px;
  inset: auto 0 var(--ui-keyboard, 0px);
  max-height: min(90dvh, calc(100dvh - var(--ui-keyboard, 0px) - var(--ui-space-4)));
  margin-inline: auto;
  border-width: var(--ui-border-width) var(--ui-border-width) 0;
  border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0;
}
/* Phones: as wide as the screen. */
@media (max-width: 48rem) {
  .ui-sheet:not([data-inline]) { width: 100%; border-inline: 0; }
}
.ui-sheet[data-inline] {
  position: static;
  width: min(var(--_w), 100%);
  margin: 0;
  border-width: var(--ui-border-width);
  border-radius: var(--ui-radius-card);
  box-shadow: none;
}
/* Only a look whose tables have a second ground has one here. */
@container style(--ui-table-stripe: var(--ui-table-ground)) { .ui-sheet { --ui-table-stripe: var(--ui-table-ground); } }
</style>
