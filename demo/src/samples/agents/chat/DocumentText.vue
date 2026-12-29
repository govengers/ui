<script setup lang="ts">
// The words of a document. Whatever somebody marks in it can be named in a wish: "Change this" stands at
// the end of the selection, for the pointer and for a finger.
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { follow } from '../../../../../ui/place'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import type { DocVersion } from '../model'
import { partOf } from '../rules/revise'
import { markNew } from './marks'

const props = defineProps<{ version: DocVersion; /** The one before, to mark what is new in this one when it comes in. */ before: DocVersion | undefined; /** Passages can be picked. */ picks: boolean; /** Of the headings in it. */ level: 2 | 3 }>()
const emit = defineEmits<{ /** `part`: in which part of the document it was marked, unless it goes over several. */ pick: [passage: string, part: number | undefined] }>()
const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
const panel = useTemplateRef<HTMLElement>('panel')

// A new version that comes in while one looks at the one before it. Going from one to the other in the list marks nothing.
watch(() => props.version, async (now, was) => {
  if (now.n !== was.n + 1 || now.at <= was.at || props.before?.n !== was.n) return
  await nextTick()
  if (root.value) markNew(root.value, was.markdown)
})

const passage = ref('')
let part: number | undefined
const blockOf = (node: Node): Element | null | undefined => (node instanceof Element ? node : node.parentElement)?.closest('p, h1, h2, h3, h4, h5, h6')
let leave = (): void => {}
function close(): void {
  leave()
  leave = () => {}
  if (panel.value?.matches(':popover-open')) panel.value.hidePopover()
}
function look(): void {
  const selection = document.getSelection()
  const range = selection !== null && selection.rangeCount > 0 && !selection.isCollapsed ? selection.getRangeAt(0) : undefined
  const text = selection?.toString().trim() ?? ''
  if (!props.picks || range === undefined || text === '' || !root.value?.contains(range.commonAncestorContainer)) return close()
  passage.value = text
  const block = blockOf(range.startContainer)
  part = block && block === blockOf(range.endContainer) ? partOf(props.version.markdown, block.textContent ?? '') : undefined
  if (!panel.value || panel.value.matches(':popover-open')) return
  panel.value.showPopover()
  leave = follow(() => { const box = range.getBoundingClientRect(); return { left: box.left, top: box.top, width: box.width, height: box.height } }, panel.value, () => ({ align: 'end', gap: 8 }), close)
}
function pick(): void {
  emit('pick', passage.value, part)
  document.getSelection()?.removeAllRanges()
  close()
}
onMounted(() => document.addEventListener('selectionchange', look))
onBeforeUnmount(() => { document.removeEventListener('selectionchange', look); close() })
</script>

<template>
  <div ref="root" class="text"><MarkdownView :source="version.markdown" :heading-level="level" /></div>
  <!-- pointerdown is kept from taking the selection away before the press has arrived. -->
  <div ref="panel" popover="manual" class="pick ui-panel" @pointerdown.prevent><Button size="sm" variant="ghost" @click="pick"><template #icon><Icon name="pencil" /></template>{{ t('agents.chat.document.change') }}</Button></div>
</template>

<style scoped>
.text { max-inline-size: var(--ui-measure); }
/* A table takes the width of the page it is on. */
.text :deep(table) { inline-size: 100%; }
.text :deep(td) { font-variant-numeric: tabular-nums; }
.pick { inset: auto; margin: 0; padding: var(--ui-space-1); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-control); background: var(--ui-raised); box-shadow: var(--ui-shadow-md); }
</style>
