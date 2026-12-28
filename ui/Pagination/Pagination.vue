<script setup lang="ts">
// Pagination: what is shown and the way through the pages under a list. Offset pages (range, page
// size, numbers, previous and next) or a cursor (previous and next only, for lists without a total).
// Controlled: it emits, the page fetches; with `to` the pages are links. Its own width decides whether
// numbers and page size stand in the row, or behind the current page between the arrows.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import { formatNumber } from '../format'
import Icon from '../Icon/Icon.vue'
import PageJump from './PageJump.vue'
import { placesOf } from './pages'
import PageSize from './PageSize.vue'

const props = withDefaults(defineProps<{
  mode?: 'offset' | 'cursor' | undefined
  /** Offset mode: the current page, 1-based. */
  page?: number | undefined
  pageSize?: number | undefined
  total?: number | undefined
  /** Offset mode: the server stopped counting at `total`, there are more. It says "1,000+", and no page is the last. */
  capped?: boolean | undefined
  pageSizes?: readonly number[] | undefined
  /** Offset mode: what is counted, in the form that fits `total`: "customers". */
  noun?: string | undefined
  /** Offset mode: the address of a page. The pages are links then, and nothing is emitted for them. */
  to?: ((page: number) => RouteLocationRaw) | undefined
  /** The page asked for is on its way. */
  loading?: boolean | undefined
  /** It did not come: the pager stands on the page whose rows are still there, and asks for the same one again. */
  error?: boolean | undefined
  /** Cursor mode: whether a page exists before and after this one. */
  hasPrevious?: boolean | undefined
  hasNext?: boolean | undefined
  /** Cursor mode: optional text at the start, e.g. "25 of many". */
  label?: string | undefined
}>(), { mode: 'offset', page: 1, pageSize: 25, total: 0, pageSizes: () => [25, 50, 100] })

const emit = defineEmits<{
  'update:page': [page: number]
  'update:pageSize': [pageSize: number]
  previous: []
  next: []
}>()

const { t, locale } = useI18n()
const router = useRouter()
const number = (value: number): string => formatNumber(value, locale.value)

// While the next page is on its way, or did not come, the rows are still those of the one before, and so is the range.
const now = computed(() => ({ page: props.page, size: props.pageSize, from: (props.page - 1) * props.pageSize + 1, to: Math.min(props.page * props.pageSize, props.capped ? Infinity : props.total), total: props.total }))
const shown = shallowRef(now.value)
watch([now, () => props.loading, () => props.error], () => { if (!props.loading && !props.error) shown.value = now.value })
/** Where the pager stands: at once on the page that is asked for, and back on the one that is shown when that did not come. */
const at = computed(() => (props.error ? shown.value : now.value))

const counted = computed(() => Math.max(1, Math.ceil(props.total / at.value.size)))
const pages = computed(() => (props.capped ? Infinity : counted.value))
/** As wide as the longest number that is drawn. */
const digits = computed(() => number(Math.max(counted.value, props.capped ? at.value.page + 1 : 0)).length)
/** The page, or the last while the asked one lies past it: rows may have gone. */
const here = computed(() => Math.min(at.value.page, pages.value))
const places = computed(() => placesOf(here.value, pages.value))
const sizes = computed(() => [...new Set([...props.pageSizes, props.pageSize])].sort((a, b) => a - b))
const sizable = computed(() => sizes.value.length > 1 && props.total > sizes.value[0]!)

const range = computed(() => {
  const { from, to } = shown.value
  const total = `${number(shown.value.total)}${props.capped ? '+' : ''}`
  // Past what the server counts, "1,001–1,025 of 1,000+" reads as a mistake.
  if (props.capped && to > shown.value.total) return [`${number(from)}–${number(to)}`, props.noun].filter(Boolean).join(' ')
  // Also on a page past the last, whose rows are gone: nothing of the list is shown there.
  if (pages.value === 1 || from > to) return props.noun ? `${total} ${props.noun}` : t('ui.inAll', { total })
  return [t('ui.rangeOf', { from: number(from), to: number(to), total }), props.noun].filter(Boolean).join(' ')
})

// Quick presses go through; only an answer that takes long shows on the arrow that asked for it.
const pressed = ref<'previous' | 'next'>()
const slow = ref(false)
watch(() => props.loading, (loading, _, onCleanup) => {
  slow.value = false
  if (!loading) return void (pressed.value = undefined)
  const timer = setTimeout(() => (slow.value = true), 400)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })

const before = computed(() => Math.min(at.value.page - 1, pages.value))
function turn(way: 'previous' | 'next'): void {
  pressed.value = way
  if (props.mode === 'cursor') return way === 'next' ? emit('next') : emit('previous')
  if (!props.to) emit('update:page', way === 'next' ? at.value.page + 1 : before.value)
}
// `false`: vue-router leaves the query out when it marks links as current, and would mark them all. At an end the
// arrow stays the link it was: another element in its place would drop the focus of whoever has just pressed it.
const link = (page: number) => (props.to ? { to: props.to(Math.min(Math.max(page, 1), pages.value)), 'aria-current-value': 'false' } : {})

function resize(size: number): void {
  emit('update:pageSize', size)
  // Keep the first visible row on screen instead of landing past the end.
  emit('update:page', Math.floor((here.value - 1) * at.value.size / size) + 1)
}

function go(page: number): void {
  pressed.value = undefined
  if (props.to) void router.push(props.to(page))
  else emit('update:page', page)
}
</script>

<template>
  <nav v-if="mode === 'cursor' || total > 0" class="ui-pagination" :aria-label="noun ? `${t('ui.pagination')}, ${noun}` : t('ui.pagination')" :aria-busy="loading || undefined">
    <div class="ui-pagination__row" :data-single="pages === 1 || undefined">
      <p v-if="mode === 'offset' || label" class="ui-pagination__range" aria-live="polite">{{ mode === 'offset' ? range : label }}</p>
      <PageSize v-if="mode === 'offset' && sizable" class="ui-pagination__size" :model-value="at.size" :sizes="sizes" @update:model-value="resize" />
      <div v-if="mode === 'cursor'" class="ui-pagination__turns">
        <Button size="sm" :disabled="!hasPrevious" :loading="slow && pressed === 'previous'" @click="turn('previous')">{{ t('ui.previous') }}<template #icon><Icon name="chevron-left" size="sm" class="ui-pagination__way" /></template></Button>
        <Button size="sm" :disabled="!hasNext" :loading="slow && pressed === 'next'" @click="turn('next')">{{ t('ui.next') }}<template #trailing><Icon name="chevron-right" size="sm" class="ui-pagination__way" /></template></Button>
      </div>
      <div v-else-if="pages > 1" class="ui-pagination__turns" :style="{ '--_digits': digits }">
        <Button size="sm" :label="t('ui.previous')" v-bind="link(before)" :disabled="at.page <= 1" :loading="slow && pressed === 'previous'" @click="turn('previous')"><template #icon><Icon name="chevron-left" size="sm" class="ui-pagination__way" /></template></Button>
        <ul class="ui-pagination__pages">
          <li v-for="place in places" :key="place">
            <RouterLink v-if="typeof place === 'number' && to" v-slot="{ href, navigate }" :to="to(place)" custom>
              <a class="ui-pagination__page" :href="href" :aria-label="t('ui.pageNumber', { page: number(place) })" :aria-current="place === at.page ? 'page' : undefined" @click="navigate">{{ number(place) }}</a>
            </RouterLink>
            <button v-else-if="typeof place === 'number'" type="button" class="ui-pagination__page" :aria-label="t('ui.pageNumber', { page: number(place) })" :aria-current="place === at.page ? 'page' : undefined" @click="go(place)">{{ number(place) }}</button>
            <PageJump v-else :pages="pages" @go="go">
              <template #trigger="{ toggle, expanded }"><button type="button" class="ui-pagination__page" v-bind="expanded" :aria-label="t('ui.goToPage')" @click="toggle"><Icon name="ellipsis" size="sm" /></button></template>
            </PageJump>
          </li>
        </ul>
        <div class="ui-pagination__here">
          <PageJump :pages="pages" @go="go">
            <template #trigger="{ toggle, expanded }"><button type="button" class="ui-pagination__page" v-bind="expanded" :aria-label="`${capped ? t('ui.pageNumber', { page: number(here) }) : t('ui.pageOf', { page: number(here), total: number(pages) })}, ${t('ui.goToPage')}`" @click="toggle">{{ capped ? number(here) : t('ui.countOf', { n: number(here), total: number(pages) }) }}<Icon name="chevron-down" size="sm" /></button></template>
            <template v-if="sizable" #default="{ close }"><PageSize :model-value="at.size" :sizes="sizes" @update:model-value="(size) => { close(); resize(size) }" /></template>
          </PageJump>
        </div>
        <Button size="sm" :label="t('ui.next')" v-bind="link(at.page + 1)" :disabled="at.page >= pages" :loading="slow && pressed === 'next'" @click="turn('next')"><template #icon><Icon name="chevron-right" size="sm" class="ui-pagination__way" /></template></Button>
      </div>
    </div>
  </nav>
</template>

<style scoped>
/* Its own width decides what has room, not the window: a list may stand in a panel. */
.ui-pagination { container-type: inline-size; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-pagination__row { display: flex; align-items: center; gap: var(--ui-space-2) var(--ui-space-6); min-height: var(--ui-control-h-sm); }
.ui-pagination__range { flex: 1; min-width: 0; margin: 0; color: var(--ui-ink-2); font-variant-numeric: tabular-nums; }
/* The script has waited already before it says that a page takes long. */
.ui-pagination__turns { --ui-loading-delay: 0ms; flex: none; display: flex; align-items: center; gap: var(--ui-space-2); margin-inline-start: auto; }
[dir="rtl"] .ui-pagination__way { scale: -1 1; }

.ui-pagination__pages { display: flex; margin: 0; padding: 0; list-style: none; }
.ui-pagination__here { display: none; }
.ui-pagination__here .ui-pagination__page { display: flex; align-items: center; justify-content: center; gap: var(--ui-space-1); padding-inline: var(--ui-space-2); color: var(--ui-ink); }
/* Every place as wide as the longest number, so that nothing moves from page to page. */
.ui-pagination__page {
  display: grid;
  place-items: center;
  min-width: max(var(--ui-control-h-sm), calc(var(--_digits) * 1ch + var(--ui-space-4)));
  height: var(--ui-control-h-sm);
  padding: 0;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink-2);
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-decoration: none;
  transition: background-color var(--ui-duration-fast) var(--ui-ease);
}
@media (hover: hover) { .ui-pagination__page:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
.ui-pagination__page:active { background: var(--ui-surface-3); transition: none; }
.ui-pagination__page[aria-expanded="true"] { background: var(--ui-surface-3); color: var(--ui-ink); }
.ui-pagination__page[aria-current] { background: var(--ui-current); color: var(--ui-on-current); box-shadow: inset 0 0 0 var(--ui-border-width) var(--ui-current-line); }
/* Forced colours drop the ground. */
@media (forced-colors: active) { .ui-pagination__page[aria-current] { border: var(--ui-border-width) solid Highlight; } }

/* A phone or a panel: the page stands between the arrows, and what has no room is behind it. */
@container (max-width: 45.99rem) {
  .ui-pagination__pages, .ui-pagination__row:not([data-single]) > .ui-pagination__size { display: none; }
  .ui-pagination__here { display: block; }
  /* With large text the count takes a line of its own, before it is a column of single words. */
  .ui-pagination__row { flex-wrap: wrap; column-gap: var(--ui-space-3); }
  .ui-pagination__range { flex-basis: 5.5rem; }
}
@media print { .ui-pagination__row > :not(.ui-pagination__range) { display: none; } }
</style>
