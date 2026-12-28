<script setup lang="ts" generic="Item">
// DetailDrawer: one record of a list, without leaving the list. With the list in its `list` slot the record
// stands beside it where both have room; else it comes over it in a Sheet, with previous and next
// through the rows on screen (D34). With `target` it subscribes to the open record while it is open, in an
// effect scope of its own that closing ends; without, the page passes the record as `item`.
import { computed, effectScope, nextTick, onBeforeUnmount, onMounted, onScopeDispose, ref, shallowRef, useId, useSlots, watch, type EffectScope } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import type { ApiError, LiveTarget, NetworkError } from '@/api/runtime'
import { useLive, useLiveConnection, type LiveRead } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Sheet from '../../Sheet/Sheet.vue'
import type { TableKey } from '../../Table/Table.vue'
import { textIn, useAddress } from '../../address'
import { rememberFocus } from '../../focus'
import DetailBeside from './DetailBeside.vue'

const props = defineProps<{
  /** The open record's id; null is closed. Use v-model. */
  modelValue: TableKey | null
  /** The ids of the rows on screen, in their order: what previous and next step through. */
  ids: TableKey[]
  title?: string | undefined
  /** The page of the record: the title leads to it. */
  to?: RouteLocationRaw | undefined
  /** The item read, e.g. `live['customers.item']`; subscribed while open. */
  target?: LiveTarget<{ id: string }, Item> | undefined
  /** The record, when the page has it and passes no target. */
  item?: Item | undefined
  /** The open record stands in the address as `?item=<id>`. */
  syncQuery?: boolean | undefined
  /** In the page flow without a backdrop, always open; docs and previews only (Sheet's inline). */
  inline?: boolean | undefined
}>()

const emit = defineEmits<{ 'update:modelValue': [id: TableKey | null]; close: [] }>()
defineSlots<{
  default?: (props: { item: Item | undefined; loading: boolean; error: ApiError | NetworkError | undefined }) => unknown
  actions?: () => unknown
  /** The list. `beside`: a record stands beside it, so a press on a row shows it; else a press may as well lead to its page. */
  list?: (props: { beside: boolean }) => unknown
}>()

const { t } = useI18n()
const id = useId()
const heading = computed(() => props.title ?? t('ui.details'))
const position = computed(() => (props.modelValue === null ? -1 : props.ids.indexOf(props.modelValue)))
const previous = computed(() => (position.value > 0 ? props.ids[position.value - 1] : undefined))
const next = computed(() => (position.value >= 0 ? props.ids[position.value + 1] : undefined))
const show = (id: TableKey | null) => emit('update:modelValue', id)

// ---- beside the list, or over it ----
/** The least a list and a record need side by side, in rem. */
const both = 54
const box = ref<HTMLElement | null>(null)
/** undefined until it is measured, so that nothing opens in the wrong place first. */
const beside = ref<boolean | undefined>(useSlots()['list'] ? undefined : false)
let observer: ResizeObserver | undefined
onMounted(() => {
  if (beside.value === false) return
  const measure = () => {
    const width = box.value?.clientWidth ?? 0
    if (width > 0 || beside.value === undefined) beside.value = width >= both * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
  }
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const inRecord = (element: Element | null): boolean => !!box.value?.querySelector('.ui-detail-beside')?.contains(element)
/** Where the person was in the list, to go back there from the record. */
let from: Element | undefined
const onListFocus = (event: FocusEvent) => (from = event.target as Element)
function closeBeside(): void {
  const back = inRecord(document.activeElement) ? rememberFocus(from) : undefined
  show(null)
  emit('close')
  if (!back) return
  // On its way out it would still hold the focus.
  ;(document.activeElement as HTMLElement).blur()
  void nextTick(back)
}

// ---- the record ----
const connection = props.target ? useLiveConnection() : undefined
const live = shallowRef<LiveRead<Item>>()
let scope: EffectScope | undefined
watch(() => props.target !== undefined && props.modelValue !== null, (open) => {
  scope?.stop()
  scope = undefined
  live.value = undefined
  const target = props.target
  if (!open || target === undefined || connection === undefined) return
  scope = effectScope()
  live.value = scope.run(() => useLive(target, () => ({ id: String(props.modelValue ?? '') }), { connection }))
}, { immediate: true })
onScopeDispose(() => scope?.stop())

const item = computed(() => live.value?.data.value ?? props.item)
const loading = computed(() => live.value?.loading.value ?? false)
const error = computed(() => live.value?.error.value)

/** A field and a menu keep their own keys, and what lies over the page. */
const own = 'input, textarea, select, [contenteditable], [role="menu"]'
function step(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.target as Element).closest(own)) return
  const to = event.key === 'ArrowLeft' ? previous.value : event.key === 'ArrowRight' ? next.value : undefined
  if (to === undefined) return
  event.preventDefault()
  show(to)
}
/** Beside the list the arrows belong to the rows while the focus is there; Escape closes from both. */
function onKeydown(event: KeyboardEvent): void {
  const target = event.target as Element
  if (event.defaultPrevented || props.modelValue === null || target.closest(`${own}, [popover], dialog`)) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeBeside()
  } else if (inRecord(target)) step(event)
}

if (props.syncQuery) {
  const { query, moved, write } = useAddress()
  const follow = () => {
    const asked = textIn(query.value, 'item')
    const to = asked === undefined ? null : props.ids.find((id) => String(id) === asked) ?? asked
    if (String(to) !== String(props.modelValue)) show(to)
  }
  if (props.modelValue === null) follow()
  watch(moved, follow)
  watch(() => props.modelValue, (id) => write({ item: id === null ? undefined : String(id) }))
}
</script>

<template>
  <div ref="box" class="ui-detail-drawer" :data-list="$slots.list ? '' : undefined" v-on="beside ? { keydown: onKeydown } : {}">
    <div v-if="$slots.list" class="ui-detail-drawer__list" @focusin="onListFocus"><slot name="list" :beside="beside === true" /></div>
    <Transition name="ui-detail-beside">
      <DetailBeside v-if="beside && modelValue !== null" :id="id" :title="heading" @close="closeBeside">
        <template #header>
          <h2 :id="`${id}-title`" class="ui-detail-drawer__title"><RouterLink v-if="to" :to="to">{{ heading }}</RouterLink><template v-else>{{ heading }}</template></h2>
        </template>
        <slot :item="item" :loading="loading" :error="error" />
        <template v-if="$slots.actions" #actions><slot name="actions" /></template>
      </DetailBeside>
    </Transition>
    <Sheet v-if="beside === false" :model-value="modelValue !== null" :title="heading" :inline="inline"
      @update:model-value="(open) => open || show(null)" @close="emit('close')" @keydown="step">
      <template #header>
        <div class="ui-detail-drawer__header">
          <div class="ui-detail-drawer__heading">
            <h2 class="ui-detail-drawer__title"><RouterLink v-if="to" :to="to">{{ heading }}</RouterLink><template v-else>{{ heading }}</template></h2>
            <p v-if="position >= 0" class="ui-detail-drawer__position">{{ t('ui.positionOf', { n: position + 1, total: ids.length }) }}</p>
          </div>
          <Button variant="ghost" :label="t('ui.previous')" :disabled="previous === undefined" @click="previous !== undefined && show(previous)">
            <template #icon><Icon name="chevron-left" /></template>
          </Button>
          <Button variant="ghost" :label="t('ui.next')" :disabled="next === undefined" @click="next !== undefined && show(next)">
            <template #icon><Icon name="chevron-right" /></template>
          </Button>
        </div>
      </template>
      <slot :item="item" :loading="loading" :error="error" />
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </Sheet>
  </div>
</template>

<style scoped>
.ui-detail-drawer:not([data-list]) { display: contents; }
.ui-detail-drawer[data-list] { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; column-gap: var(--ui-space-6); min-width: 0; }
/* The list has its new width at once: what moves is the record alone. */
.ui-detail-drawer[data-list]:has(> .ui-detail-beside) { grid-template-columns: minmax(0, 1fr) clamp(19rem, 34%, 26rem); }
.ui-detail-drawer__list { min-width: 0; }
.ui-detail-drawer__header { display: flex; align-items: center; gap: var(--ui-space-1); }
.ui-detail-drawer__heading { flex: 1; min-width: 0; }
.ui-detail-drawer__title { font-size: var(--ui-text-lg); overflow-wrap: anywhere; }
.ui-detail-drawer__title > a { color: inherit; text-decoration: none; }
@media (hover: hover) { .ui-detail-drawer__title > a:hover { color: var(--ui-accent); text-decoration: underline; } }
.ui-detail-drawer__position { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; }
</style>
