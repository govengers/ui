<script setup lang="ts">
// Sheet: a panel from an edge on the native <dialog> (D9), on phones always from the bottom, where a
// finger pulls it down again. How it opens, stays and leaves is ui/modal.ts; its parts are Dialog's
// DialogFrame.vue. This file is its size, its place and the pull.
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import DialogFrame from '../Dialog/DialogFrame.vue'
import { usePanel, type PanelProps } from '../Dialog/panel'
import { swipe } from '../swipe'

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

const phone = matchMedia('(max-width: 48rem)')
const narrow = ref(phone.matches)
const onWidth = (): void => void (narrow.value = phone.matches)
phone.addEventListener('change', onWidth)
onBeforeUnmount(() => phone.removeEventListener('change', onWidth))
const edge = computed(() => (narrow.value ? 'bottom' : props.side))

const pulls = computed(() => !props.inline && !props.persistent)
/** Taken by its head. From the side only with a finger: a mouse there selects the title. */
function onPointerdown(event: PointerEvent): void {
  const head = (event.target as Element).closest('.ui-dialog__header')
  if (!head || !sheet.value?.contains(head) || !pulls.value || props.busy) return
  if (edge.value !== 'bottom' && event.pointerType === 'mouse') return
  swipe(event, sheet.value, [edge.value === 'bottom' ? 'down' : edge.value], close)
}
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
    v-bind="bind"
    @pointerdown="onPointerdown"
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
  color: var(--ui-ink);
  box-shadow: var(--ui-shadow-lg);
  overflow: hidden;
  /* It holds the focus itself where no control should: its edge says so well enough. */
  outline: none;
  /* Not under [open]: during the exit open is gone while allow-discrete keeps display: flex. */
  flex-direction: column;
}
/* Only when open: a display value on the closed dialog would override the UA's display: none. */
.ui-sheet[open] { display: flex; }
@media (max-height: 28rem) { .ui-sheet { overflow-y: auto; } }
.ui-sheet[data-size="sm"] { --_w: 20rem; }
.ui-sheet[data-size="lg"] { --_w: 40rem; }
.ui-sheet[data-size="xl"] { --_w: 56rem; }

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
  box-shadow: var(--ui-shadow-md);
}
</style>
