<script setup lang="ts">
// Sheet: a side panel on desktop, a bottom sheet on phones, on the native <dialog> (D9). How it opens,
// stays and leaves is ui/modal.ts, shared with Dialog; this file is its parts and its look. `inline`
// shows it in the page flow.
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { useModal } from '../modal'

const props = withDefaults(defineProps<{
  /** The accessible name; shown as the heading unless the header slot replaces it. */
  title: string
  /** Desktop only; phones always get a bottom sheet. */
  side?: 'right' | 'left' | undefined
  /** A CSS length; desktop only. */
  width?: string | undefined
  /** The call behind it runs: nothing closes it until the answer is there. */
  busy?: boolean | undefined
  /** No X button; Escape and a press beside it do nothing. The actions are the only way out. */
  persistent?: boolean | undefined
  /** Open in the page flow without showModal(): no backdrop, no focus trap. Docs and previews only. */
  inline?: boolean | undefined
}>(), { side: 'right', width: '28rem' })

/** Open state. */
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const id = useId()
const sheet = ref<HTMLDialogElement | null>(null)
const { bind, close } = useModal(sheet, open, {
  busy: () => props.busy,
  persistent: () => props.persistent,
  inline: () => props.inline,
  closed: () => emit('close'),
})
</script>

<template>
  <dialog
    ref="sheet"
    class="ui-sheet"
    :data-side="side"
    :data-inline="inline || undefined"
    :style="{ '--ui-sheet-w': width }"
    :aria-labelledby="$slots.header ? undefined : `${id}-title`"
    :aria-label="$slots.header ? title : undefined"
    v-bind="bind"
  >
    <header class="ui-sheet__header">
      <div class="ui-sheet__heading">
        <slot name="header"><h2 :id="`${id}-title`" class="ui-sheet__title">{{ title }}</h2></slot>
      </div>
      <Button v-if="!persistent" variant="ghost" :label="t('ui.close')" data-modal-close :disabled="busy" @click="close">
        <template #icon><Icon name="x" /></template>
      </Button>
    </header>
    <div class="ui-sheet__body"><slot /></div>
    <footer v-if="$slots.actions" class="ui-sheet__actions"><slot name="actions" /></footer>
  </dialog>
</template>

<style scoped>
/* How it slides in, its scrim and reduced motion: .ui-sheet in ui/motion.css. */
.ui-sheet {
  /* --ui-sheet-w comes from the width prop. */
  position: fixed;
  inset: 0 0 0 auto;
  width: min(var(--ui-sheet-w), 100%);
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  border-inline-start: var(--ui-border-width) solid var(--ui-raised-line);
  background: var(--ui-raised);
  color: var(--ui-ink);
  box-shadow: var(--ui-shadow-lg);
  /* Not under [open]: during the exit open is gone while allow-discrete keeps display: flex. */
  flex-direction: column;
}
.ui-sheet[data-side="left"] {
  inset: 0 auto 0 0;
  border-inline-start: 0;
  border-inline-end: var(--ui-border-width) solid var(--ui-raised-line);
}
/* Only when open: a display value on the closed dialog would override the UA's display: none. */
.ui-sheet[open] { display: flex; }
.ui-sheet[data-inline] {
  position: static;
  height: auto;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-md);
}

.ui-sheet__header {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-topbar-h);
  padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) var(--ui-card-p);
  border-block-end: var(--ui-border-width) solid var(--ui-divider);
}
.ui-sheet__heading { flex: 1; min-width: 0; }
.ui-sheet__title { font-size: var(--ui-text-lg); }
.ui-sheet__body {
  /* Its own scroll box: a sticky header or footer in it sits flush with its edges, not at the
     shell's bars and not at its padding. */
  --ui-sticky-top: calc(-1 * var(--ui-card-p));
  --ui-sticky-bottom: calc(-1 * var(--ui-card-p));
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: var(--ui-card-p);
}
.ui-sheet__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--ui-space-2);
  padding: var(--ui-space-3) var(--ui-card-p);
  border-block-start: var(--ui-border-width) solid var(--ui-divider);
}

/* Phones: a bottom sheet, full width, up to 90% of the screen high; side and width do not apply. */
@media (max-width: 48rem) {
  .ui-sheet[data-side]:not([data-inline]) {
    --ui-sheet-x: 0;
    --ui-sheet-y: 1;
    inset: auto 0 0;
    width: 100%;
    height: auto;
    max-height: 90dvh;
    border: 0;
    border-block-start: var(--ui-border-width) solid var(--ui-raised-line);
    border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0;
  }
}
</style>
