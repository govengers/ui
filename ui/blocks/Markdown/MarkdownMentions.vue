<script setup lang="ts">
// Who can be meant: the list at the caret of MarkdownEditor. The text keeps the focus, so the editor
// moves the active row and this only draws it, above every box it stands in.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { follow, type Box } from '../../place'
import type { MentionOption } from './mentions'

const props = defineProps<{
  id: string
  options: readonly MentionOption[]
  active: number
  /** Where the @ stands on the screen. */
  anchor: () => Box
}>()
const emit = defineEmits<{ choose: [option: MentionOption]; close: [] }>()
const { t } = useI18n()
const list = ref<HTMLElement | null>(null)

let leave: (() => void) | undefined
onMounted(() => {
  list.value!.showPopover()
  leave = follow(props.anchor, list.value!, () => ({}), () => emit('close'))
})
onBeforeUnmount(() => leave?.())
watch(() => props.active, () => list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }), { flush: 'post' })
</script>

<template>
  <ul :id="id" ref="list" popover="manual" role="listbox" class="ui-markdown-mentions ui-panel" :aria-label="t('ui.mentions')">
    <li v-for="(option, index) in options" :id="`${id}-${index}`" :key="option.value" role="option" class="ui-markdown-mentions__option" :aria-selected="index === active" @mousedown.prevent @click="emit('choose', option)">
      <span class="ui-markdown-mentions__name">{{ option.label }}</span>
      <span v-if="option.hint" class="ui-markdown-mentions__hint">{{ option.hint }}</span>
    </li>
  </ul>
</template>

<style scoped>
.ui-markdown-mentions {
  position: fixed;
  inset: auto;
  min-width: 14rem;
  max-width: min(22rem, calc(100vw - var(--ui-space-4)));
  margin: 0;
  padding: var(--ui-space-1);
  overflow-y: auto;
  list-style: none;
  color: var(--ui-ink);
  background: var(--ui-raised);
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-control);
  box-shadow: var(--ui-shadow-md);
}
.ui-markdown-mentions__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-4);
  min-height: var(--ui-control-h-sm);
  padding: 0 var(--ui-space-3);
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-control) - var(--ui-space-1) - var(--ui-border-width)));
  font-size: var(--ui-text-sm);
  cursor: pointer;
}
@media (hover: hover) { .ui-markdown-mentions__option:hover { background: var(--ui-surface-2); } }
.ui-markdown-mentions__option[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-markdown-mentions__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-markdown-mentions__hint { flex: none; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-markdown-mentions__option[aria-selected="true"] .ui-markdown-mentions__hint { color: inherit; }
</style>
