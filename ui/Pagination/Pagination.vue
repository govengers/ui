<script setup lang="ts">
// Pagination: what is shown and the way through the pages under a list. Offset pages (range, page
// size, numbers, previous and next) or a cursor (previous and next only, for lists without a total).
// Controlled: it emits, the page fetches; with `to` the pages are links. By its own width it is one
// line of range and arrows, then with the numbers, then with the page size.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import { formatNumber } from '../format'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import Popover from '../Popover/Popover.vue'
import Select from '../Select/Select.vue'
import { placesOf } from './pages'

const props = withDefaults(defineProps<{
  mode?: 'offset' | 'cursor' | undefined
  /** Offset mode: the current page, 1-based. */
  page?: number | undefined
  pageSize?: number | undefined
  total?: number | undefined
  pageSizes?: readonly number[] | undefined
  /** Offset mode: what is counted, in the form that fits `total`: "customers". */
  noun?: string | undefined
  /** Offset mode: the address of a page. The pages are links then, and nothing is emitted for them. */
  to?: ((page: number) => RouteLocationRaw) | undefined
  /** The page asked for is on its way. */
  loading?: boolean | undefined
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

const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const places = computed(() => placesOf(props.page, pages.value))
const sizes = computed(() => [...new Set([...props.pageSizes, props.pageSize])].sort((a, b) => a - b))

// While the next page is on its way the rows are still those of the one before, and so is the range.
const now = computed(() => ({ from: (props.page - 1) * props.pageSize + 1, to: Math.min(props.page * props.pageSize, props.total), total: props.total }))
const shown = shallowRef(now.value)
watch([now, () => props.loading], () => { if (!props.loading) shown.value = now.value })
const range = computed(() => {
  const { from, to, total } = shown.value
  if (pages.value === 1) return props.noun ? `${number(total)} ${props.noun}` : t('ui.inAll', { total: number(total) })
  return [t('ui.rangeOf', { from: number(from), to: number(to), total: number(total) }), props.noun].filter(Boolean).join(' ')
})

// Quick presses go through; only an answer that takes long shows on the arrow that asked for it.
const pressed = ref<'previous' | 'next'>()
const slow = ref(false)
watch(() => props.loading, (loading, _, onCleanup) => {
  slow.value = false
  if (!loading) return
  const timer = setTimeout(() => (slow.value = true), 400)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })

function turn(way: 'previous' | 'next'): void {
  pressed.value = way
  if (props.mode === 'cursor') return way === 'next' ? emit('next') : emit('previous')
  if (!props.to) emit('update:page', props.page + (way === 'next' ? 1 : -1))
}
// `false`: vue-router leaves the query out when it marks links as current, and would mark them all.
const link = (page: number) => (props.to && page >= 1 && page <= pages.value ? { to: props.to(page), 'aria-current-value': 'false' } : {})

function resize(size: number): void {
  emit('update:pageSize', size)
  // Keep the first visible row on screen instead of landing past the end.
  emit('update:page', Math.floor((now.value.from - 1) / size) + 1)
}

const wanted = ref('')
const refused = ref('')
function jump(close: () => void): void {
  const page = Number(wanted.value.trim() || NaN)
  if (!Number.isInteger(page) || page < 1 || page > pages.value) {
    refused.value = t('ui.pageBetween', { pages: number(pages.value) })
    return
  }
  close()
  if (props.to) void router.push(props.to(page))
  else emit('update:page', page)
}
function fresh(): void {
  wanted.value = refused.value = ''
}
</script>

<template>
  <nav v-if="mode === 'cursor' || total > 0" class="ui-pagination" :aria-label="t('ui.pagination')" :aria-busy="loading || undefined">
    <div class="ui-pagination__row">
      <p v-if="mode === 'offset' || label" class="ui-pagination__range" aria-live="polite">{{ mode === 'offset' ? range : label }}</p>
      <label v-if="mode === 'offset' && total > sizes[0]!" class="ui-pagination__size">
        {{ t('ui.rowsPerPage') }}
        <Select size="sm" class="ui-pagination__select" :model-value="pageSize" :options="sizes.map(size => ({ value: size, label: String(size) }))" @update:model-value="size => resize(Number(size))" />
      </label>
      <div v-if="mode === 'cursor'" class="ui-pagination__turns">
        <Button size="sm" :disabled="!hasPrevious" :loading="slow && pressed === 'previous'" @click="turn('previous')">{{ t('ui.previous') }}<template #icon><Icon name="chevron-left" size="sm" class="ui-pagination__way" /></template></Button>
        <Button size="sm" :disabled="!hasNext" :loading="slow && pressed === 'next'" @click="turn('next')">{{ t('ui.next') }}<template #trailing><Icon name="chevron-right" size="sm" class="ui-pagination__way" /></template></Button>
      </div>
      <div v-else-if="pages > 1" class="ui-pagination__turns" :style="{ '--_digits': number(pages).length }">
        <Button size="sm" :label="t('ui.previous')" v-bind="link(page - 1)" :disabled="page <= 1" :loading="slow && pressed === 'previous'" @click="turn('previous')"><template #icon><Icon name="chevron-left" size="sm" class="ui-pagination__way" /></template></Button>
        <ul class="ui-pagination__pages">
          <li v-for="place in places" :key="place">
            <RouterLink v-if="typeof place === 'number' && to" v-slot="{ href, navigate }" :to="to(place)" custom>
              <a class="ui-pagination__page" :href="href" :aria-label="t('ui.pageNumber', { page: number(place) })" :aria-current="place === page ? 'page' : undefined" @click="navigate">{{ number(place) }}</a>
            </RouterLink>
            <button v-else-if="typeof place === 'number'" type="button" class="ui-pagination__page" :aria-label="t('ui.pageNumber', { page: number(place) })" :aria-current="place === page ? 'page' : undefined" @click="emit('update:page', place)">{{ number(place) }}</button>
            <Popover v-else align="center" :label="t('ui.goToPage')" @open="fresh">
              <template #trigger="{ toggle, expanded }"><button type="button" class="ui-pagination__page" v-bind="expanded" :aria-label="t('ui.goToPage')" @click="toggle"><Icon name="ellipsis" size="sm" /></button></template>
              <template #default="{ close }">
                <form class="ui-pagination__jump" novalidate @submit.prevent="jump(close)">
                  <Field :label="t('ui.goToPage')" :error="refused || undefined">
                    <div class="ui-pagination__wanted">
                      <Input v-model="wanted" name="page" size="sm" inputmode="numeric" autocomplete="off" :placeholder="`1–${number(pages)}`" @update:model-value="refused = ''" />
                      <Button type="submit" size="sm">{{ t('ui.go') }}</Button>
                    </div>
                  </Field>
                </form>
              </template>
            </Popover>
          </li>
        </ul>
        <Button size="sm" :label="t('ui.next')" v-bind="link(page + 1)" :disabled="page >= pages" :loading="slow && pressed === 'next'" @click="turn('next')"><template #icon><Icon name="chevron-right" size="sm" class="ui-pagination__way" /></template></Button>
      </div>
    </div>
  </nav>
</template>

<style scoped>
/* Its own width decides what has room, not the window: a list may stand in a panel. */
.ui-pagination { container-type: inline-size; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-pagination__row { display: flex; align-items: center; gap: var(--ui-space-2) var(--ui-space-6); min-height: var(--ui-control-h-sm); }
.ui-pagination__range { flex: 1; min-width: 0; margin: 0; color: var(--ui-ink-2); font-variant-numeric: tabular-nums; }
.ui-pagination__size { display: none; align-items: center; white-space: nowrap; }
.ui-pagination__select { width: 4.5rem; }
/* Set once and then left alone: quieter than the arrows, which are used on every page. */
.ui-pagination__select :deep(select:not(:focus-visible)) { background-color: transparent; border-color: transparent; }
@media (hover: hover) { .ui-pagination__select :deep(select:hover:not(:focus-visible)) { background-color: var(--ui-surface); border-color: var(--ui-field-line-hover); } }
.ui-pagination__turns { flex: none; display: flex; align-items: center; gap: var(--ui-space-2); margin-inline-start: auto; }
[dir="rtl"] .ui-pagination__way { scale: -1 1; }

.ui-pagination__pages { display: none; margin: 0; padding: 0; list-style: none; }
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
.ui-pagination__page[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
/* Forced colours drop the ground. */
@media (forced-colors: active) { .ui-pagination__page[aria-current] { border: var(--ui-border-width) solid Highlight; } }

.ui-pagination__jump { width: 14rem; padding: var(--ui-space-3); }
.ui-pagination__wanted { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); }

@container (min-width: 34rem) { .ui-pagination__pages { display: flex; } }
@container (min-width: 46rem) { .ui-pagination__size { display: flex; } }
</style>
