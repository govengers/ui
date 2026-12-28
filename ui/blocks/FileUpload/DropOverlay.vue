<script setup lang="ts">
// DropOverlay: the whole window takes files. As soon as some are dragged over it, it says where they
// will end up; let go anywhere, they are there. Nothing of it is on the page before.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import { accepts, typeNames } from '../../FileTile/file'
import { formatBytes } from '../../format'
import { topModal } from '../../modal'
import { useFileDrop } from './fileDrop'
import { families } from './useUploads'

const props = withDefaults(defineProps<{
  /** Where they go: "Drop to add to Contracts / Leases". */
  title?: string | undefined
  /** As in `accept` of an input. What is dragged and does not fit is refused before it is let go, where the browser tells. */
  accept?: readonly string[] | undefined
  /** Bytes per file, only said here. */
  maxSize?: number | undefined
  /** Pasted files are taken too. */
  paste?: boolean | undefined
  disabled?: boolean | undefined
}>(), { accept: () => [], paste: true })
const emit = defineEmits<{ files: [files: File[]] }>()

const { t, locale } = useI18n()
const panel = ref<HTMLElement | null>(null)
const home = ref<HTMLElement | null>(null)
const { over, dragged } = useFileDrop({ take: (files) => emit('files', files), anywhere: true, paste: () => props.paste, disabled: () => props.disabled }, () => home.value)

/** All of them are of a type that is not taken. An empty type says nothing. */
const refused = computed(() => dragged.value !== undefined && dragged.value.count > 0 && dragged.value.types.every((type) => type !== '' && !accepts({ name: '', type }, props.accept)))
const types = computed(() => typeNames(props.accept, families(t)))
const listed = (type: 'conjunction' | 'disjunction'): string => new Intl.ListFormat(locale.value, { type }).format(types.value)
const hint = computed(() => {
  if (refused.value) return t('ui.fileWrongType', { types: listed('disjunction') })
  const size = props.maxSize === undefined ? undefined : t('ui.maxFileSize', { max: formatBytes(props.maxSize, locale.value) })
  return [types.value.length > 0 ? listed('conjunction') : undefined, size].filter(Boolean).join(', ')
})

// Over everything, also over what sticks: a popover stands in the top layer, in a dialog only inside it.
watch(over, async (shows) => {
  await nextTick()
  if (shows && !panel.value?.matches(':popover-open')) panel.value?.showPopover?.()
  else if (!shows) panel.value?.hidePopover?.()
}, { flush: 'post' })
</script>

<template>
  <span ref="home" hidden />
  <Teleport to="body" :disabled="topModal !== null">
    <div ref="panel" class="ui-drop-overlay" popover="manual" :data-refused="refused || undefined" role="status">
      <template v-if="over">
        <Icon :name="refused ? 'ban' : 'upload'" size="lg" />
        <p class="ui-drop-overlay__title">{{ refused ? t('ui.dropRefused') : (title ?? t('ui.dropNow', { n: dragged?.count || 1 }, dragged?.count || 1)) }}</p>
        <p v-if="hint" class="ui-drop-overlay__hint">{{ hint }}</p>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
/* A sheet over the window, a little inside its edges: the page around it stays to be seen. It takes no
   pointer, so a place under it that takes files of its own still gets them. */
.ui-drop-overlay {
  position: fixed;
  inset: var(--ui-space-4);
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--ui-space-2);
  width: auto;
  height: auto;
  margin: 0;
  padding: var(--ui-space-6);
  border: 2px dashed var(--ui-accent);
  border-radius: var(--ui-radius-card);
  background: color-mix(in srgb, var(--ui-raised) 94%, transparent);
  color: var(--ui-ink);
  text-align: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--ui-duration-fast) var(--ui-ease-out), display var(--ui-duration-fast), overlay var(--ui-duration-fast);
  transition-behavior: allow-discrete;
}
.ui-drop-overlay:not(:popover-open) { display: none; }
.ui-drop-overlay:popover-open { opacity: 1; }
@starting-style { .ui-drop-overlay:popover-open { opacity: 0; } }
.ui-drop-overlay::backdrop { background: transparent; }
.ui-drop-overlay > :deep(.ui-icon) { color: var(--ui-accent); animation: ui-drop-overlay-rise var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-drop-overlay-rise { from { opacity: 0; translate: 0 var(--ui-travel); } }
.ui-drop-overlay__title { max-width: 30ch; font-family: var(--ui-font-display); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-display); letter-spacing: var(--ui-tracking-display); line-height: var(--ui-leading-tight); text-wrap: balance; }
.ui-drop-overlay__hint { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ui-drop-overlay[data-refused] { border-color: var(--ui-danger); }
.ui-drop-overlay[data-refused] > :deep(.ui-icon) { color: var(--ui-danger); }
</style>
