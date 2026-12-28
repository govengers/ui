<script setup lang="ts">
// What somebody wrote: Markdown, with the names in it as links and your own name marked.
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { directWith } from '../derive/places'
import { openDirect } from '../commands/channels'
import { addressOf } from '../places'
import { state } from '../state'
import { markNames, type Name } from './names'

const props = defineProps<{ text: string }>()
const router = useRouter()
const root = ref<HTMLElement | null>(null)

function make(name: Name, word: string): HTMLElement {
  const element = document.createElement(name.kind === 'you' ? 'mark' : 'a')
  element.textContent = word
  if (element instanceof HTMLAnchorElement && name.kind !== 'you') {
    element.href = router.resolve(addressOf({ conversation: name.kind === 'channel' ? name.id : directWith(state, [name.id])?.id ?? name.id })).href
    element.dataset['name'] = name.id
    element.dataset['kind'] = name.kind
  }
  return element
}
async function mark(): Promise<void> {
  await nextTick()
  if (root.value) markNames(root.value, make)
}
onMounted(mark)
watch(() => props.text, mark)

/** A link inside the application goes through its router; one with a modifier key opens as the browser does it. */
function follow(event: MouseEvent): void {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-name]') : null
  if (link === null || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  const id = link.dataset['name']!
  void router.push(addressOf({ conversation: link.dataset['kind'] === 'channel' ? id : openDirect({ people: [id] }).id }))
}
</script>

<template>
  <div ref="root" class="text" @click="follow"><MarkdownView :source="text" /></div>
</template>

<style scoped>
.text :deep(a[data-name]) { color: var(--ui-accent); font-weight: var(--ui-weight-medium); text-decoration: none; }
@media (hover: hover) { .text :deep(a[data-name]:hover) { text-decoration: underline; } }
.text :deep(mark) { padding-inline: 0.2em; border-radius: var(--ui-radius-sm); background: var(--ui-accent-soft); color: var(--ui-on-accent-soft); font-weight: var(--ui-weight-medium); }
</style>
