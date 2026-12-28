<script setup lang="ts">
// PageThumbs: every page small, to go to one of them. A strip beside the pages, or a grid in a Popover.
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PagePaper from './PagePaper.vue'
import type { PageInfo } from './pages'

const props = defineProps<{
  pages: readonly PageInfo[]
  current: number
  grid?: boolean | undefined
}>()
const emit = defineEmits<{ go: [page: number] }>()
defineSlots<{ default?: (scope: { page: PageInfo; number: number }) => unknown }>()

const { t } = useI18n()
const list = ref<HTMLElement | null>(null)
/** The strip goes along with the reader, and only itself scrolls. */
watch(() => props.current, async () => {
  await nextTick()
  const now = list.value?.querySelector<HTMLElement>('[aria-current]')
  if (!list.value || !now) return
  const [outer, inner] = [list.value.getBoundingClientRect(), now.getBoundingClientRect()]
  if (inner.top < outer.top) list.value.scrollTop += inner.top - outer.top - outer.height / 3
  else if (inner.bottom > outer.bottom) list.value.scrollTop += inner.bottom - outer.bottom + outer.height / 3
}, { immediate: true, flush: 'post' })
</script>

<template>
  <ol ref="list" class="ui-thumbs" :data-layout="grid ? 'grid' : 'strip'" :data-many="pages.length > 12 || undefined" :aria-label="t('ui.pages')">
    <li v-for="(page, index) in pages" :key="index">
      <button type="button" class="ui-thumbs__page" :aria-current="index + 1 === current ? 'page' : undefined" :aria-label="page.label ?? t('ui.pageNumber', { page: index + 1 })" @click="emit('go', index + 1)">
        <span class="ui-thumbs__frame"><PagePaper :page="page" thumb class="ui-thumbs__paper"><slot :page="page" :number="index + 1" /></PagePaper></span>
        <span class="ui-thumbs__number">{{ page.label ?? index + 1 }}</span>
      </button>
    </li>
  </ol>
</template>

<style scoped>
.ui-thumbs { margin: 0; padding: 0; list-style: none; }
.ui-thumbs[data-layout="strip"] { display: flex; flex-direction: column; gap: var(--ui-space-2); overflow-y: auto; padding: var(--ui-space-4) var(--ui-space-3); }
.ui-thumbs[data-layout="grid"] { display: grid; grid-template-columns: repeat(auto-fill, minmax(5rem, 1fr)); gap: var(--ui-space-2); }
.ui-thumbs__page { appearance: none; display: grid; border: 0; background: none; font: inherit; inline-size: 100%; gap: var(--ui-space-1); padding: var(--ui-space-1); border-radius: var(--ui-radius-control); color: var(--ui-muted); cursor: pointer; }
/* A long document: what is out of sight is not drawn. */
.ui-thumbs[data-many] .ui-thumbs__paper { content-visibility: auto; }
/* Round the paper and not on it: the ring belongs to the theme, the paper is always light. */
.ui-thumbs__frame { display: block; }
.ui-thumbs__number { font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; text-align: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-thumbs__page[aria-current] { color: var(--ui-ink); }
.ui-thumbs__page[aria-current] > .ui-thumbs__frame { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
/* The one that is seen has the ring round its paper, the focus the one round all of it: both can be told at once. */
.ui-thumbs__page:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 0; }
@media (hover: hover) {
  .ui-thumbs__page:hover { color: var(--ui-ink); }
  .ui-thumbs__page:hover:not([aria-current]) > .ui-thumbs__frame { outline: 1px solid var(--ui-border-strong); outline-offset: 2px; }
}
</style>
