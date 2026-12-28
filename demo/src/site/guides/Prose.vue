<script setup lang="ts">
// Text of a card, made to HTML while the site was built (scripts/pieces/prose.ts). Its links to
// other cards are addresses of this site: they go through the router and know the site's base.
import { onMounted, onUpdated, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'

defineProps<{ html: string }>()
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
  <div ref="box" class="prose" @click="go" v-html="html" />
</template>

<style scoped>
.prose { line-height: var(--ui-leading); overflow-wrap: break-word; }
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
.prose :deep(pre) { margin-block: 0; padding: var(--ui-space-4); overflow-x: auto; border-radius: var(--ui-radius-control); background: var(--ui-sunk); font-size: var(--ui-text-sm); }
.prose :deep(pre code) { font-size: inherit; }
.prose :deep(pre i) { font-style: normal; }
.prose :deep(pre .c) { color: var(--ui-muted); }
.prose :deep(pre .s) { color: var(--ui-success-ink); }
.prose :deep(pre :is(.k, .t)) { color: var(--ui-accent); }
.prose :deep(pre .n) { color: var(--ui-warning-ink); }
.prose :deep(pre .a) { color: var(--ui-info-ink); }
.prose :deep(pre .p) { color: var(--ui-ink-2); }
</style>
