<script setup lang="ts">
// Text of a card, made to HTML while the site was built (scripts/pieces/prose.ts). Its links to
// other cards are addresses of this site: they go through the router and know the site's base.
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import CodeView from '../pieces/CodeView.vue'
import { blocksOf } from './blocks'

const props = defineProps<{ html: string }>()
/** Code gets the button that copies it. */
const blocks = computed(() => blocksOf(props.html))
const router = useRouter()
const box = useTemplateRef<HTMLElement>('box')
// The address as it was written stays beside the one that works, so a second pass finds it again.
function address(): void {
  for (const link of box.value?.querySelectorAll<HTMLAnchorElement>('a[data-to]') ?? []) {
    link.dataset['to'] ||= link.getAttribute('href')!
    link.href = router.resolve(link.dataset['to']).href
  }
}
onMounted(address)
onUpdated(address)
function go(event: MouseEvent): void {
  const to = (event.target as Element).closest<HTMLAnchorElement>('a[data-to]')?.dataset['to']
  if (!to || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  void router.push(to)
}
</script>

<template>
  <div ref="box" class="prose" @click="go">
    <template v-for="(block, index) in blocks" :key="index">
      <div v-if="block.code !== undefined" class="block"><CodeView :html="block.code" label="Copy the code" /></div>
      <!-- eslint-disable-next-line vue/no-v-html: made from this repository's own files while the site is built -->
      <div v-else v-html="block.html" />
    </template>
  </div>
</template>

<style scoped>
.prose { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); line-height: var(--ui-leading); overflow-wrap: break-word; }
.block { border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); overflow: clip; }
.prose :deep(code.w) { white-space: nowrap; }
.prose :deep(:is(p, ul, ol)) { max-width: var(--ui-measure); }
.prose :deep(:is(ul, ol)) { margin-block: 0; padding-inline-start: var(--ui-space-5); }
.prose :deep(:is(p, ul, ol, pre, .scroll) + *) { margin-block-start: var(--ui-space-4); }
.prose :deep(li + li) { margin-block-start: var(--ui-space-2); }
.prose :deep(li::marker) { color: var(--ui-muted); }
.prose :deep(:is(p, li, td) code) { padding: 0.1em 0.3em; border-radius: var(--ui-radius-sm); background: var(--ui-sunk); font-size: 0.875em; }
.prose :deep(a:has(> code)) { text-decoration-color: var(--ui-border-strong); }
.prose :deep(a > code) { color: var(--ui-accent); }
.prose :deep(.scroll) { overflow-x: auto; }
.prose :deep(table) { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.prose :deep(:is(th, td)) { padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-2) 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: start; vertical-align: baseline; }
.prose :deep(th) { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
@media (max-width: 48rem) {
  .prose :deep(table:has(td[data-head])) { display: block; }
  .prose :deep(table:has(td[data-head]) thead) { display: none; }
  .prose :deep(table:has(td[data-head]) :is(tbody, tr, td)) { display: block; }
  .prose :deep(table:has(td[data-head]) tr) { padding-block: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  .prose :deep(table:has(td[data-head]) td:first-child) { padding: 0; }
  .prose :deep(table:has(td[data-head]) td) { border: 0; }
  .prose :deep(table:has(td[data-head]) td:first-child) { margin-block-end: var(--ui-space-1); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
  .prose :deep(table td[data-head]) { position: relative; padding: 0.125rem 0 0.125rem 7rem; }
  .prose :deep(td[data-head])::before { content: attr(data-head); position: absolute; inset-inline-start: 0; color: var(--ui-muted); }
}
.prose :deep(li pre) { margin-block: 0; padding: var(--ui-space-4); overflow-x: auto; border-radius: var(--ui-radius-control); background: var(--ui-sunk); font-size: var(--ui-text-sm); }
.prose :deep(li pre code) { font-size: inherit; }
.prose :deep(li pre i) { font-style: normal; }
.prose :deep(li pre .c) { color: var(--ui-muted); }
.prose :deep(li pre .s) { color: var(--ui-success-ink); }
.prose :deep(li pre :is(.k, .t)) { color: var(--ui-accent); }
.prose :deep(li pre .n) { color: var(--ui-warning-ink); }
.prose :deep(li pre .a) { color: var(--ui-info-ink); }
.prose :deep(li pre .p) { color: var(--ui-ink-2); }
</style>
