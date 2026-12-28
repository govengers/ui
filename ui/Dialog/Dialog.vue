<script setup lang="ts">
// Dialog: the native <dialog> as a modal in the middle, a panel at the bottom on phones (D9). How it
// opens, stays and leaves is ui/modal.ts, shared with Sheet; this file is its parts and its look.
// `inline` shows it in the page flow.
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { useModal } from '../modal'

const props = withDefaults(defineProps<{
  title: string
  description?: string | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  variant?: 'default' | 'danger' | undefined
  /** The call behind it runs: nothing closes it until the answer is there. */
  busy?: boolean | undefined
  /** No X button; Escape and a press beside it do nothing. The actions are the only way out. */
  persistent?: boolean | undefined
  /** Open in the page flow without showModal(): no backdrop, no focus trap. Docs and previews only. */
  inline?: boolean | undefined
}>(), { size: 'md', variant: 'default' })

/** Open state. */
const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const id = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const { bind, close } = useModal(dialog, open, {
  busy: () => props.busy,
  persistent: () => props.persistent,
  inline: () => props.inline,
  closed: () => emit('close'),
})
</script>

<template>
  <dialog
    ref="dialog"
    class="ui-dialog ui-modal"
    :data-size="size"
    :data-variant="variant"
    :data-inline="inline || undefined"
    :aria-labelledby="`${id}-title`"
    :aria-describedby="description ? `${id}-description` : undefined"
    v-bind="bind"
  >
    <header class="ui-dialog__header">
      <Icon v-if="variant === 'danger'" name="triangle-exclamation-point" class="ui-dialog__icon" />
      <h2 :id="`${id}-title`" class="ui-dialog__title">{{ title }}</h2>
      <Button v-if="!persistent" variant="ghost" :label="t('ui.close')" class="ui-dialog__close" data-modal-close :disabled="busy" @click="close">
        <template #icon><Icon name="x" /></template>
      </Button>
    </header>
    <p v-if="description" :id="`${id}-description`" class="ui-dialog__description">{{ description }}</p>
    <div v-if="$slots.default" class="ui-dialog__body"><slot /></div>
    <footer v-if="$slots.actions" class="ui-dialog__actions"><slot name="actions" /></footer>
  </dialog>
</template>

<style scoped>
/* How it comes and goes, its ground and reduced motion: .ui-modal in ui/motion.css. */
.ui-dialog {
  width: 100%;
  max-width: 32rem;
  max-height: calc(100dvh - 2 * var(--ui-space-8));
  padding: 0;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  color: var(--ui-ink);
  box-shadow: var(--ui-shadow-lg);
  /* Not under [open]: during the exit open is gone while allow-discrete keeps display: flex. */
  flex-direction: column;
}
/* Only when open: a display value on the closed dialog would override the UA's display: none. */
.ui-dialog[open] { display: flex; }
.ui-dialog[data-size="sm"] { max-width: 24rem; }
.ui-dialog[data-size="lg"] { max-width: 48rem; }
.ui-dialog[data-inline] { position: static; margin: 0; }

/* Every part pads itself; the last one closes the panel. */
.ui-dialog > :last-child { padding-block-end: var(--ui-card-p); }
.ui-dialog__header {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  padding: var(--ui-card-p) var(--ui-card-p) 0;
}
.ui-dialog__title { flex: 1; min-width: 0; font-size: var(--ui-text-lg); }
.ui-dialog__icon { color: var(--ui-danger); }
.ui-dialog__close { margin-block: calc(var(--ui-space-2) * -1); margin-inline-end: calc(var(--ui-space-2) * -1); }
.ui-dialog__description { padding: var(--ui-space-2) var(--ui-card-p) 0; color: var(--ui-muted); }
.ui-dialog__body {
  /* Its own scroll box: a sticky header in it sits flush with its top edge, not at the shell's
     top bar and not at its padding; a sticky footer at its bottom edge (no padding there while the
     actions follow, the panel's end padding without them, below). */
  --ui-sticky-top: calc(-1 * var(--ui-space-4));
  --ui-sticky-bottom: 0px;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: var(--ui-space-4) var(--ui-card-p) 0;
}
.ui-dialog__body:last-child { --ui-sticky-bottom: calc(-1 * var(--ui-card-p)); }
.ui-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--ui-space-2);
  padding: var(--ui-space-5) var(--ui-card-p) 0;
}

/* Phones: a bottom panel, full width; the body scrolls between a fixed header and footer. */
@media (max-width: 48rem) {
  .ui-dialog:not([data-inline]) {
    max-width: none;
    max-height: 90dvh;
    margin: auto 0 0;
    border-block-end: 0;
    border-radius: var(--ui-radius-card) var(--ui-radius-card) 0 0;
  }
}
</style>
